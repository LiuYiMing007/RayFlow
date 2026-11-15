import { useState } from "react";
import { Proposal, useAnalysis, type Candidate } from "./DesignTools";
import FitChart from "./FitChart";
import { parseTargetCsv } from "./model";
import type { Project, Spectrum, TargetPoint } from "./types";
import type { ToolSnapshot } from "./tools/state";
import type { ToolIntent } from "./tools/useToolHost";

type Curve = Pick<Spectrum, "wavelength_nm" | "R_percent" | "T_percent">;
type Match = {
  kind: "global" | "material" | "stack" | "section";
  label: string;
  count: number;
  whole: number;
  relative: number;
  scales: number[];
  rmse: number;
  spectrum: Curve;
  at_bound: boolean;
  weak: boolean;
  converged: boolean;
};
type Result = {
  initial_rmse: number;
  original: Curve;
  points: TargetPoint[];
  range: number[];
  search_points: number;
  candidates: Match[];
};
const labels = {
  global: "整体",
  material: "材料",
  stack: "膜堆组",
  section: "指定区段",
};
type Face = "front" | "back";

export default function StackMatchingTool({
  snapshot,
  send,
}: {
  snapshot: ToolSnapshot;
  send: (action: ToolIntent) => Promise<void>;
}) {
  const task = useAnalysis(snapshot.scope);
  const [file, setFile] = useState<{ name: string; points: TargetPoint[] }>();
  const [percent, setPercent] = useState("3");
  const [low, setLow] = useState("");
  const [high, setHigh] = useState("");
  const [sections, setSections] = useState<Record<Face, string>>({
    front: "",
    back: "",
  });
  const [result, setResult] = useState<{
    data: Result;
    before: Project;
    scope: string;
  }>();
  const [selected, setSelected] = useState(0);
  const project = snapshot.project;
  const match = result?.data.candidates[selected];
  const compensation = (): Candidate | undefined => {
    if (!match || !result) return;
    const next = structuredClone(result.before);
    [...next.layers, ...(next.back_layers || [])].forEach((layer, i) => {
      layer.thickness_nm /= match.scales[i];
    });
    return { before: result.before, project: next, scope: result.scope };
  };

  function run() {
    try {
      if (!file) throw Error("请先导入实测 CSV");
      const ranges = (["front", "back"] as const).flatMap((face) =>
        sections[face]
          .trim()
          .split(/[,，\s]+/)
          .filter(Boolean)
          .map((value) => {
            const match = /^(\d+)(?:[-–](\d+))?$/.exec(value);
            if (!match) throw Error("请输入层号或区段，例如 17-49, 8");
            return [face, Number(match[1]), Number(match[2] ?? match[1])];
          }),
      );
      const before = structuredClone(project);
      setResult(undefined);
      setSelected(0);
      void task.run<Result>(
        {
          action: "match_stack",
          project: { ...before, target_points: file.points },
          options: {
            percent: Number(percent),
            range_nm: [
              low ? Number(low) : before.settings.start_nm,
              high ? Number(high) : before.settings.end_nm,
            ],
            ranges,
          },
        },
        (data) => setResult({ data, before, scope: snapshot.scope }),
      );
    } catch (error) {
      task.setError(String(error));
    }
  }

  return (
    <section className="design-tool fit-workbench">
      <header className="fit-heading">
        <h2>膜堆匹配优化</h2>
        <p>
          依次对照整体、单种材料、膜堆组和指定层段。每个假设使用一个厚度系数，带「+
          整体」的行另拟合一个整体基准。
        </p>
      </header>
      <fieldset disabled={task.running} onChange={() => setResult(undefined)}>
        <label>
          实测 CSV{" "}
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const input = e.currentTarget;
              const selectedFile = input.files?.[0];
              if (!selectedFile) return;
              input.value = "";
              setResult(undefined);
              setFile(undefined);
              task.setError("");
              try {
                if (selectedFile.size > 2_000_000)
                  throw Error("实测 CSV 不能超过 2 MB");
                setFile({
                  name: selectedFile.name,
                  points: parseTargetCsv(await selectedFile.text()),
                });
              } catch (error) {
                task.setError(String(error));
              }
            }}
          />
        </label>
        {file && (
          <p>
            {file.name} · {file.points.length} 个波长点
          </p>
        )}
        <div className="sheet-toolbar">
          <label>
            最大厚度偏差 %{" "}
            <input
              type="number"
              min="0.01"
              max="10"
              step="0.1"
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
            />
          </label>
          <label>
            起点 nm{" "}
            <input
              type="number"
              placeholder={String(project.settings.start_nm)}
              value={low}
              onChange={(e) => setLow(e.target.value)}
            />
          </label>
          <label>
            终点 nm{" "}
            <input
              type="number"
              placeholder={String(project.settings.end_nm)}
              value={high}
              onChange={(e) => setHigh(e.target.value)}
            />
          </label>
        </div>
        <div className="sheet-toolbar">
          <label>
            前表面层号{" "}
            <input
              placeholder="17-49, 8"
              value={sections.front}
              onChange={(e) =>
                setSections({ ...sections, front: e.target.value })
              }
            />
          </label>
          {!!project.back_layers?.length && (
            <label>
              后表面层号{" "}
              <input
                placeholder="1-4"
                value={sections.back}
                onChange={(e) =>
                  setSections({ ...sections, back: e.target.value })
                }
              />
            </label>
          )}
          <button disabled={!file} onClick={run}>
            比较膜堆匹配
          </button>
        </div>
      </fieldset>
      {task.running && <button onClick={task.stop}>停止比较</button>}
      {task.error && <p role="alert">{task.error}</p>}
      {result && match && (
        <>
          <p>
            基准 RMSE {result.data.initial_rmse.toFixed(4)} 个百分点 ·{" "}
            {result.data.range.join("–")} nm · {result.data.points.length}{" "}
            点评分 / {result.data.search_points} 点搜索
          </p>
          <div className="sheet-scroll">
            <table className="engineering-sheet">
              <thead>
                <tr>
                  <th>假设</th>
                  <th>影响层数</th>
                  <th>整体基准</th>
                  <th>局部倍数</th>
                  <th>RMSE (pp)</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                {result.data.candidates.map((row, i) => (
                  <tr key={i}>
                    <td>
                      <button
                        aria-pressed={i === selected}
                        onClick={() => setSelected(i)}
                      >
                        {labels[row.kind]} · {row.label}
                      </button>
                    </td>
                    <td>{row.count}</td>
                    <td>{row.whole.toFixed(6)}</td>
                    <td>{row.relative.toFixed(6)}</td>
                    <td>{row.rmse.toFixed(4)}</td>
                    <td>
                      {row.weak ? "难以区分 " : ""}
                      {row.at_bound ? "达到限幅 " : ""}
                      {!row.converged ? "搜索未收敛" : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <FitChart
            original={result.data.original}
            fitted={match.spectrum}
            points={result.data.points}
            range={result.data.range}
          />
          <p>
            拟合倍数描述实测对应的厚薄方向。补偿按各层拟合倍数取倒数，需结合工艺复验。若几个假设残差相近，仅凭这条曲线无法区分。
          </p>
          {match.rmse < result.data.initial_rmse && (
            <Proposal
              key={selected}
              candidate={compensation()!}
              snapshot={snapshot}
              send={send}
              applied={() => setResult(undefined)}
              title="工艺补偿预览"
              label="应用倒数补偿（可撤销）"
            />
          )}
        </>
      )}
    </section>
  );
}
