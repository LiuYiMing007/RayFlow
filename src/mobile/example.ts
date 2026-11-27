import type { Project } from "../types";
/** Synthetic reference constants for exploring the app, not measured coating data. */
export function exampleProject(): Project {
  return {
    schema_version: 1,
    id: "rayflow-pocket-example-v1",
    name: "示例 · 单层减反膜",
    layer_order: "substrate_to_air",
    settings: {
      start_nm: 400,
      end_nm: 700,
      step_nm: 1,
      reference_nm: 550,
      angle_deg: 0,
      polarization: "unpolarized",
      incident_n: 1,
      substrate_n: 1.52,
      incident_material: "REF_AIR",
      substrate_material: "REF_GLASS",
    },
    materials: [
      {
        name: "REF_AIR",
        display_name: "空气（示例）",
        n: 1,
        k: 0,
        color: "#ffffff",
        role: "medium",
        model: "constant",
        source: "合成验证常数，非实测数据",
      },
      {
        name: "REF_GLASS",
        display_name: "玻璃（示例）",
        n: 1.52,
        k: 0,
        color: "#c6ded5",
        role: "substrate",
        model: "constant",
        source: "合成验证常数，非实测数据",
      },
      {
        name: "REF_LOW",
        display_name: "低折射率膜（示例）",
        n: 1.38,
        k: 0,
        color: "#80b49d",
        role: "film",
        model: "constant",
        source: "合成验证常数，非实测数据",
      },
    ],
    layers: [
      {
        id: "example-layer",
        material: "REF_LOW",
        thickness_nm: 550 / (4 * 1.38),
      },
    ],
  };
}
