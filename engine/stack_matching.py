"""Compare small, explicitly scoped thickness-drift hypotheses."""
import copy

import numpy as np
from scipy.optimize import least_squares

from models import number, validate
from optics import _polarized_rt, active_materials


def match_stack(project, options):
    p = validate(copy.deepcopy(project))
    settings = p['settings']
    front = p['layers']
    back = p.get('back_layers', [])
    layers = front + back
    nominal = np.array([layer['thickness_nm'] for layer in layers])
    active = nominal > 0
    if not active.any():
        raise ValueError('需要有效的非零厚度膜层')
    limit = number(options.get('percent', 3), '最大系数偏差 (%)', 0.01, 10) / 100
    lo, hi = options.get('range_nm', [settings['start_nm'], settings['end_nm']])
    lo = number(lo, '起点', settings['start_nm'], settings['end_nm'])
    hi = number(hi, '终点', lo, settings['end_nm'], strict=True)
    for material in active_materials(p):
        bounds = material.get('range_nm')
        if bounds and material.get('model') != 'constant' and len(material.get('samples') or []) != 1:
            lo, hi = max(lo, bounds[0]), min(hi, bounds[1])
    points = [q for q in p.get('target_points', []) if lo <= q['wavelength_nm'] <= hi]
    if len(points) < 10:
        raise ValueError('设计、材料与实测数据的交集至少需要 10 个波长点')
    waves = np.array([q['wavelength_nm'] for q in points])
    target = np.array([[q.get('R_percent', np.nan), q.get('T_percent', np.nan)] for q in points])
    used = np.isfinite(target)
    subset = np.unique(np.linspace(0, len(points) - 1, min(1001, len(points)), dtype=int))

    def spectrum(scales, wavelengths):
        for layer, thickness in zip(layers, nominal * scales):
            layer['thickness_nm'] = float(thickness)
        pol = settings['polarization']
        if pol == 'unpolarized' and settings['angle_deg'] != 0:
            return (np.array(_polarized_rt(p, wavelengths, 's')) +
                    np.array(_polarized_rt(p, wavelengths, 'p'))).T * 50
        return np.array(_polarized_rt(p, wavelengths, 's' if pol == 'unpolarized' else pol)).T * 100

    def chart(rt):
        return dict(wavelength_nm=waves.tolist(), R_percent=rt[:, 0].tolist(), T_percent=rt[:, 1].tolist())

    def rmse(rt):
        return float(np.sqrt(np.mean((rt - target)[used] ** 2)))

    baseline = spectrum(np.ones(len(layers)), waves)
    thickness_capacity = min(1 + limit, 1e6 / nominal[active].max())
    candidates = []
    seen = set()

    def fit(kind, label, mask, whole=False):
        mask = mask & active
        if not mask.any() or (kind != 'global' and mask.all()):
            return
        key = (kind, tuple(mask), whole)
        if key in seen:
            return
        seen.add(key)
        if whole and not (active & ~mask).any():
            return
        # With two parameters, fit disjoint regions directly. Their ratio is
        # the section multiplier relative to the complementary stack.
        masks = [active & ~mask, mask] if whole else [mask]
        upper = [min(1 + limit, 1e6 / nominal[m].max()) for m in masks]
        if kind == 'global':
            upper = [thickness_capacity]

        def scales(values):
            factors = np.ones(len(layers))
            for m, value in zip(masks, values):
                factors[m] = value
            return factors

        def residual(values):
            return (spectrum(scales(values), waves[subset]) - target[subset])[used[subset]]

        solution = min(
            (least_squares(residual, np.clip(np.full(len(masks), seed), 1-limit, upper),
                           bounds=(1-limit, upper), max_nfev=22, diff_step=1e-5)
             for seed in (1, 1-limit/2, 1+limit/2)),
            key=lambda result: result.cost,
        )
        values = solution.x
        singular = np.linalg.svd(solution.jac, compute_uv=False)
        weak = singular[-1] <= max(1e-3, singular[0] * 1e-3)
        rt = spectrum(scales(values), waves)
        candidates.append(dict(
            kind=kind, label=label, rmse=rmse(rt), spectrum=chart(rt),
            whole=float(values[0]) if whole or kind == 'global' else 1.0,
            relative=float(values[-1] / values[0]) if whole else (1.0 if kind == 'global' else float(values[0])),
            scales=scales(values).tolist(), count=int(mask.sum()),
            at_bound=bool(np.any(np.isclose(values, upper, atol=1e-5)) or
                          np.any(np.isclose(values, 1-limit, atol=1e-5))),
            weak=bool(weak), converged=bool(solution.success),
        ))

    fit('global', '全部膜层', active)
    material_names = list(dict.fromkeys(l['material'] for l in layers if l['thickness_nm'] > 0))
    groups = list(dict.fromkeys((i >= len(front), l.get('group', 0))
                                for i, l in enumerate(layers) if l.get('group', 0) and nominal[i] > 0))
    if len(material_names) > 12 or len(groups) > 16:
        raise ValueError('自动对照支持至多 12 种膜层材料和 16 个表面组')
    for name in material_names:
        mask = np.array([l['material'] == name for l in layers])
        fit('material', name, mask)
        fit('material', name + ' + 整体', mask, True)
    for rear, group in groups:
        mask = np.array([(i >= len(front)) == rear and l.get('group', 0) == group
                         for i, l in enumerate(layers)])
        name = f'{"后" if rear else "前"}表面 G{group}'
        fit('stack', name, mask)
        fit('stack', name + ' + 整体', mask, True)
    ranges = options.get('ranges', [])
    if not isinstance(ranges, list) or len(ranges) > 8:
        raise ValueError('最多比较 8 个指定区段')
    for side, start, end in ranges:
        count = len(front) if side == 'front' else len(back)
        if side not in ('front', 'back') or type(start) is not int or type(end) is not int or not 1 <= start <= end <= count:
            raise ValueError('指定区段超出膜层范围')
        offset = 0 if side == 'front' else len(front)
        mask = (np.arange(len(layers)) >= offset + start - 1) & (np.arange(len(layers)) < offset + end)
        name = f'{"前" if side == "front" else "后"}表面 {start}–{end} 层'
        fit('section', name, mask)
        fit('section', name + ' + 整体', mask, True)
    return dict(initial_rmse=rmse(baseline), original=chart(baseline), points=points,
                range=[lo, hi], candidates=candidates, search_points=len(subset))
