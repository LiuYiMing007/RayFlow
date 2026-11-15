import copy
import unittest

from test_engine import fixture
from optics import calculate_spectrum
from stack_matching import match_stack


class StackMatchingTests(unittest.TestCase):
    def test_section_drift_keeps_baseline_and_recovers_two_coefficients(self):
        project = fixture()
        measured = copy.deepcopy(project)
        for index, layer in enumerate(measured['layers']):
            layer['thickness_nm'] *= 0.997 if index < 2 else 1.012
        spectrum = calculate_spectrum(measured)
        project['target_points'] = [
            {'wavelength_nm': wavelength, 'T_percent': max(0, min(100, value))}
            for wavelength, value in zip(spectrum['wavelength_nm'], spectrum['T_percent'])
        ]
        original = copy.deepcopy(project)
        result = match_stack(project, {'ranges': [['front', 3, 4]]})
        section = next(row for row in result['candidates']
                       if row['kind'] == 'section' and ' + 整体' in row['label'])
        self.assertEqual(project, original)
        self.assertGreater(result['initial_rmse'], 0.01)
        self.assertLess(section['rmse'], 1e-6)
        self.assertAlmostEqual(section['whole'], 0.997, places=6)
        self.assertAlmostEqual(section['relative'], 1.012 / 0.997, places=6)
        for scale, layer, sample in zip(section['scales'], project['layers'], measured['layers']):
            self.assertAlmostEqual(sample['thickness_nm'] / scale, layer['thickness_nm'], places=5)
