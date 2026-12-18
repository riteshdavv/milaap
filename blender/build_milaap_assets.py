"""Blender 5.3 Python script to generate realistic MILAAP ballroom assets (.blend + .glb).

Run:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python blender/build_milaap_assets.py
"""

from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy

ROOT = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT / "apps" / "web" / "public" / "assets" / "models"
BLEND_PATH = ROOT / "blender" / "milaap_ballroom.blend"


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(
    name: str,
    color: tuple[float, float, float, float],
    metallic: float = 0.0,
    roughness: float = 0.5,
    emission: tuple[float, float, float, float] | None = None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if alpha < 1.0:
            bsdf.inputs["Alpha"].default_value = alpha
            mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else "OPAQUE"
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def export_selected_glb(filepath: Path, objs: list[bpy.types.Object]) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
    )


def build_round_table(
    cloth_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Create a sculpted round banquet table with organic pleated tablecloth folds."""
    mesh = bpy.data.meshes.new("RoundTableClothMesh")
    obj = bpy.data.objects.new("RoundTableCloth", mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    segs = 64
    rings = 10
    top_r = 0.90
    height = 0.70

    # Create rings from floor (z=0.02) up to tabletop (z=0.70) and center cap
    ring_verts: list[list[bmesh.types.BMVert]] = []
    for r_idx in range(rings + 1):
        t = r_idx / rings  # 0 = floor, 1 = tabletop rim
        z = 0.02 + t * (height - 0.02)
        # Skirt flares slightly at bottom, curves softly at top rim
        base_r = top_r + (1.0 - t) * 0.14
        row: list[bmesh.types.BMVert] = []
        for s in range(segs):
            ang = (2.0 * math.pi * s) / segs
            # Organic fabric pleats strongest near bottom, fading to smooth at tabletop
            fold = (1.0 - t) ** 1.3 * (
                0.032 * math.sin(18 * ang) + 0.015 * math.cos(31 * ang + 0.7)
            )
            rad = base_r + fold
            v = bm.verts.new((rad * math.cos(ang), rad * math.sin(ang), z))
            row.append(v)
        ring_verts.append(row)

    for r_idx in range(rings):
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((
                ring_verts[r_idx][s],
                ring_verts[r_idx][ns],
                ring_verts[r_idx + 1][ns],
                ring_verts[r_idx + 1][s],
            ))

    # Top flat surface with slight inner bevel
    inner_row = []
    for s in range(segs):
        ang = (2.0 * math.pi * s) / segs
        inner_row.append(bm.verts.new((0.86 * math.cos(ang), 0.86 * math.sin(ang), height + 0.008)))
    for s in range(segs):
        ns = (s + 1) % segs
        bm.faces.new((ring_verts[-1][s], ring_verts[-1][ns], inner_row[ns], inner_row[s]))

    center_v = bm.verts.new((0.0, 0.0, height + 0.01))
    for s in range(segs):
        ns = (s + 1) % segs
        bm.faces.new((inner_row[s], inner_row[ns], center_v))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    for poly in mesh.polygons:
        poly.use_smooth = True
    obj.data.materials.append(cloth_mat)

    # Subtle gold charger rim accent at tabletop edge
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.89,
        minor_radius=0.012,
        major_segments=48,
        minor_segments=8,
        location=(0, 0, height + 0.005),
    )
    rim = bpy.context.active_object
    rim.name = "TableGoldRim"
    rim.data.materials.append(gold_mat)

    return [obj, rim]


def _add_cylinder_part(
    name: str,
    p1: tuple[float, float, float],
    p2: tuple[float, float, float],
    radius: float,
    mat: bpy.types.Material,
    segs: int = 8,
) -> bpy.types.Object:
    dx, dy, dz = p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]
    length = math.sqrt(dx * dx + dy * dy + dz * dz)
    mid = ((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2)

    bpy.ops.mesh.primitive_cylinder_add(
        vertices=segs,
        radius=radius,
        depth=length,
        location=mid,
    )
    obj = bpy.context.active_object
    obj.name = name

    # Align Z axis to (dx, dy, dz)
    from mathutils import Vector

    vec = Vector((dx, dy, dz)).normalized()
    quat = Vector((0, 0, 1)).rotation_difference(vec)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = quat
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.data.materials.append(mat)
    return obj


def build_chiavari_chair(
    gold_mat: bpy.types.Material,
    cushion_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Create an authentic multi-rung gold Chiavari banquet chair."""
    objs: list[bpy.types.Object] = []
    seat_h = 0.44
    back_h = 0.90
    w = 0.19
    d = 0.19

    # 4 legs
    legs = [
        ((-w, -d, 0.0), (-w, -d, seat_h)),
        ((w, -d, 0.0), (w, -d, seat_h)),
        ((-w, d, 0.0), (-w, d + 0.02, seat_h)),
        ((w, d, 0.0), (w, d + 0.02, seat_h)),
    ]
    for i, (p1, p2) in enumerate(legs):
        objs.append(_add_cylinder_part(f"ChairLeg_{i}", p1, p2, 0.015, gold_mat))

    # Stretcher rails
    objs.append(_add_cylinder_part("StretchL", (-w, -d, 0.16), (-w, d, 0.16), 0.009, gold_mat))
    objs.append(_add_cylinder_part("StretchR", (w, -d, 0.16), (w, d, 0.16), 0.009, gold_mat))
    objs.append(_add_cylinder_part("StretchBack", (-w, d, 0.16), (w, d, 0.16), 0.009, gold_mat))

    # Backrest uprights (slightly reclined)
    objs.append(_add_cylinder_part("BackPostL", (-w, d + 0.02, seat_h), (-w, d + 0.06, back_h), 0.015, gold_mat))
    objs.append(_add_cylinder_part("BackPostR", (w, d + 0.02, seat_h), (w, d + 0.06, back_h), 0.015, gold_mat))

    # Horizontal ladder rungs
    for r_i, rz in enumerate((0.58, 0.72, 0.88)):
        t = (rz - seat_h) / (back_h - seat_h)
        ry = d + 0.02 + t * 0.04
        objs.append(_add_cylinder_part(f"BackRung_{r_i}", (-w, ry, rz), (w, ry, rz), 0.012, gold_mat))

    # Vertical Chiavari spindles
    for s_i, sx in enumerate((-0.09, 0.0, 0.09)):
        objs.append(_add_cylinder_part(f"Spindle_{s_i}", (sx, d + 0.03, 0.58), (sx, d + 0.058, 0.88), 0.007, gold_mat))

    # Seat cushion
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, seat_h + 0.025))
    cushion = bpy.context.active_object
    cushion.name = "ChairCushion"
    cushion.scale = (w * 2.05, d * 2.05, 0.055)
    bpy.ops.object.transform_apply(scale=True)
    bpy.ops.object.modifier_add(type="BEVEL")
    cushion.modifiers["Bevel"].width = 0.015
    cushion.modifiers["Bevel"].segments = 2
    for poly in cushion.data.polygons:
        poly.use_smooth = True
    cushion.data.materials.append(cushion_mat)
    objs.append(cushion)

    return objs


def build_centerpiece(
    gold_mat: bpy.types.Material,
    crystal_mat: bpy.types.Material,
    rose_mat: bpy.types.Material,
    ivory_mat: bpy.types.Material,
    coral_mat: bpy.types.Material,
    leaf_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Create a centered gold-and-crystal trumpet vase with a lush rose & eucalyptus bouquet."""
    objs: list[bpy.types.Object] = []

    # 1. Centered Gold Pedestal Base + Slender Stem + Flared Rim (all on x=0, y=0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.11, depth=0.025, location=(0, 0, 0.0125))
    foot = bpy.context.active_object
    foot.data.materials.append(gold_mat)
    objs.append(foot)

    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.055, radius2=0.028, depth=0.16, location=(0, 0, 0.10))
    stem = bpy.context.active_object
    for poly in stem.data.polygons:
        poly.use_smooth = True
    stem.data.materials.append(gold_mat)
    objs.append(stem)

    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.032, radius2=0.14, depth=0.14, location=(0, 0, 0.25))
    bowl = bpy.context.active_object
    for poly in bowl.data.polygons:
        poly.use_smooth = True
    bowl.data.materials.append(crystal_mat)
    objs.append(bowl)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.138,
        minor_radius=0.009,
        major_segments=28,
        minor_segments=8,
        location=(0, 0, 0.32),
    )
    rim = bpy.context.active_object
    rim.data.materials.append(gold_mat)
    objs.append(rim)

    # 2. Lush Dome of 21 Sculpted Blooms seated snugly inside the vase rim (z = 0.31..0.44)
    mats = [rose_mat, ivory_mat, coral_mat]
    # Center crown + 2 concentric rings
    bloom_specs: list[tuple[tuple[float, float, float], float, bpy.types.Material]] = [
        ((0.0, 0.0, 0.41), 0.068, ivory_mat),
    ]
    for i in range(6):
        ang = (2 * math.pi * i) / 6
        bloom_specs.append((
            (0.085 * math.cos(ang), 0.085 * math.sin(ang), 0.375),
            0.062,
            mats[i % 3],
        ))
    for i in range(12):
        ang = (2 * math.pi * i) / 12 + 0.25
        bloom_specs.append((
            (0.145 * math.cos(ang), 0.145 * math.sin(ang), 0.335),
            0.052,
            mats[(i + 1) % 3],
        ))

    for idx, (loc, rad, mat) in enumerate(bloom_specs):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rad, location=loc)
        bloom = bpy.context.active_object
        bloom.name = f"Bloom_{idx}"
        # Slightly flatten blooms vertically like real roses/peonies
        bloom.scale = (1.05, 1.05, 0.82)
        bpy.ops.object.transform_apply(scale=True)
        for poly in bloom.data.polygons:
            poly.use_smooth = True
        bloom.data.materials.append(mat)
        objs.append(bloom)

    # 3. Organic Tapered Eucalyptus Foliage Leaves radiating from the vase rim
    for i in range(10):
        ang = (2 * math.pi * i) / 10
        bpy.ops.mesh.primitive_ico_sphere_add(
            subdivisions=1,
            radius=0.045,
            location=(0.185 * math.cos(ang), 0.185 * math.sin(ang), 0.305),
        )
        leaf = bpy.context.active_object
        leaf.scale = (1.8, 0.75, 0.22)
        leaf.rotation_euler = (0.0, 0.35, ang)
        bpy.ops.object.transform_apply(scale=True)
        leaf.data.materials.append(leaf_mat)
        objs.append(leaf)

    return objs


def build_chandelier(
    gold_mat: bpy.types.Material,
    crystal_mat: bpy.types.Material,
    flame_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Create a 2-tier grand crystal & brass ballroom chandelier."""
    objs: list[bpy.types.Object] = []

    # Central brass stem
    objs.append(_add_cylinder_part("Stem", (0, 0, -0.8), (0, 0, 2.2), 0.045, gold_mat, segs=12))

    # Upper & lower brass rings
    for r_i, (rad, z) in enumerate(((1.25, 0.35), (0.78, -0.25))):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=rad,
            minor_radius=0.035,
            major_segments=32,
            minor_segments=8,
            location=(0, 0, z),
        )
        ring = bpy.context.active_object
        ring.name = f"ChandelierRing_{r_i}"
        ring.data.materials.append(gold_mat)
        objs.append(ring)

    # 12 Candle arms + glowing flame bulbs + hanging crystal drops
    for i in range(12):
        ang = (2 * math.pi * i) / 12
        cx, cy = 1.25 * math.cos(ang), 1.25 * math.sin(ang)
        objs.append(_add_cylinder_part(f"Arm_{i}", (0, 0, 0.05), (cx, cy, 0.35), 0.016, gold_mat))

        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.06, location=(cx, cy, 0.48))
        bulb = bpy.context.active_object
        bulb.data.materials.append(flame_mat)
        objs.append(bulb)

        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.04, radius2=0.005, depth=0.28, location=(cx, cy, 0.16))
        drop = bpy.context.active_object
        drop.data.materials.append(crystal_mat)
        objs.append(drop)

    # Lower crystal basket
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.05, radius2=0.76, depth=0.65, location=(0, 0, -0.58))
    basket = bpy.context.active_object
    for poly in basket.data.polygons:
        poly.use_smooth = True
    basket.data.materials.append(crystal_mat)
    objs.append(basket)

    return objs


def build_mandap_stage(
    marble_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    crimson_mat: bpy.types.Material,
    ivory_mat: bpy.types.Material,
    rose_mat: bpy.types.Material,
    coral_mat: bpy.types.Material,
    leaf_mat: bpy.types.Material,
    crystal_mat: bpy.types.Material,
    flame_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Create a royal Indian wedding Mandap facing +Y(Three +Z) toward the dance floor & entrance."""
    objs: list[bpy.types.Object] = []
    bloom_mats = [ivory_mat, rose_mat, coral_mat]

    # Two-step marble dais + crimson velvet stage carpet
    for i, (w, d, h, z) in enumerate(((13.2, 5.0, 0.22, 0.11), (11.8, 4.2, 0.20, 0.32))):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, z))
        step = bpy.context.active_object
        step.name = f"StageStep_{i}"
        step.scale = (w, d, h)
        bpy.ops.object.transform_apply(scale=True)
        step.data.materials.append(marble_mat)
        objs.append(step)

    # Gold step trim + crimson carpet runner on top dais
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.15, 0.43))
    carpet = bpy.context.active_object
    carpet.scale = (9.6, 3.3, 0.02)
    bpy.ops.object.transform_apply(scale=True)
    carpet.data.materials.append(crimson_mat)
    objs.append(carpet)

    # 4 Floral-Wrapped Mandap Pillars (front pair + back pair)
    pillar_coords = [(-3.6, -1.2), (3.6, -1.2), (-3.6, 1.3), (3.6, 1.3)]
    for idx, (px, py) in enumerate(pillar_coords):
        objs.append(_add_cylinder_part(f"MandapPillar_{idx}", (px, py, 0.42), (px, py, 4.3), 0.14, gold_mat, segs=16))
        # Spiral floral clusters up the pillar
        for k in range(6):
            ang = k * 1.1
            pz = 1.0 + k * 0.55
            bpy.ops.mesh.primitive_ico_sphere_add(
                subdivisions=1,
                radius=0.22,
                location=(px + 0.16 * math.cos(ang), py + 0.16 * math.sin(ang), pz),
            )
            fl = bpy.context.active_object
            fl.data.materials.append(bloom_mats[k % 3])
            objs.append(fl)

    # Ornate Golden Domed Canopy + Scalloped Front Arch
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.05, 4.35))
    canopy = bpy.context.active_object
    canopy.scale = (7.8, 3.0, 0.24)
    bpy.ops.object.transform_apply(scale=True)
    canopy.data.materials.append(gold_mat)
    objs.append(canopy)

    # Central lotus dome above canopy
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1.55, location=(0, 0.05, 4.45))
    dome = bpy.context.active_object
    dome.scale = (1.4, 0.9, 0.55)
    bpy.ops.object.transform_apply(scale=True)
    dome.data.materials.append(gold_mat)
    objs.append(dome)

    # Mini Crystal Chandelier hanging under Mandap canopy
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.05, radius2=0.58, depth=0.75, location=(0, 0.25, 3.65))
    mini_ch = bpy.context.active_object
    mini_ch.data.materials.append(crystal_mat)
    objs.append(mini_ch)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.14, location=(0, 0.25, 3.8))
    mini_bulb = bpy.context.active_object
    mini_bulb.data.materials.append(flame_mat)
    objs.append(mini_bulb)

    # Lush Floral Archway + Hanging Jasmine/Marigold Toran Drops across front (y = +1.3)
    for i in range(13):
        gx = -3.6 + i * 0.6
        gz = 4.25 - 0.35 * math.sin(math.pi * (i / 12.0))
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.28, location=(gx, 1.32, gz))
        fl = bpy.context.active_object
        fl.data.materials.append(bloom_mats[i % 3])
        objs.append(fl)
        if i % 2 == 1:
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.18, location=(gx, 1.35, gz - 0.22))
            lf = bpy.context.active_object
            lf.data.materials.append(leaf_mat)
            objs.append(lf)
        if i in (2, 4, 6, 8, 10):
            for d in range(1, 4):
                bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.09, location=(gx, 1.32, gz - d * 0.24))
                dr = bpy.context.active_object
                dr.data.materials.append(ivory_mat if d % 2 == 1 else rose_mat)
                objs.append(dr)

    # Draped Crimson Side Curtains flanking the Mandap
    for cx in (-3.45, 3.45):
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.28, depth=3.6, location=(cx, 1.15, 2.35))
        curtain = bpy.context.active_object
        curtain.scale = (1.3, 0.6, 1.0)
        bpy.ops.object.transform_apply(scale=True)
        curtain.data.materials.append(crimson_mat)
        objs.append(curtain)

    # Back Wall Golden Halo Ring behind Thrones (y = -1.15)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=1.85,
        minor_radius=0.08,
        major_segments=36,
        minor_segments=8,
        location=(0, -1.15, 2.15),
        rotation=(math.pi / 2, 0, 0),
    )
    halo = bpy.context.active_object
    halo.data.materials.append(gold_mat)
    objs.append(halo)

    # Twin Carved Gold & Crimson Royal Thrones FACING the dance floor & entrance
    # Note: In Blender, -Y becomes +Z (towards audience) in glTF! So backrests sit at y = +0.55?
    # Wait: Blender +Y -> glTF -Z (away from audience), Blender -Y -> glTF +Z (toward audience)!
    # So backrest at y = +0.55 means backrest is behind (+Z? NO: +Y in Blender = -Z in Three.js = NORTH wall!)
    # Let's verify: Stage is at z = -15.5. Audience is at z > -13 (i.e. +Z in Three.js = -Y in Blender).
    # Therefore, backrest MUST be at +Y in Blender (North), and seat cushion at -Y (South, facing audience)!
    for tx in (-0.9, 0.9):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(tx, -0.15, 0.72))
        seat = bpy.context.active_object
        seat.scale = (0.8, 0.72, 0.50)
        bpy.ops.object.transform_apply(scale=True)
        seat.data.materials.append(crimson_mat)
        objs.append(seat)

        # Medallion oval backrest on the North (+Y) side
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=24,
            radius=0.45,
            depth=0.14,
            location=(tx, 0.25, 1.38),
            rotation=(math.pi / 2, 0, 0),
        )
        back = bpy.context.active_object
        back.scale = (1.0, 1.0, 1.35)
        bpy.ops.object.transform_apply(scale=True)
        back.data.materials.append(crimson_mat)
        objs.append(back)

        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.47,
            minor_radius=0.045,
            major_segments=28,
            minor_segments=8,
            location=(tx, 0.25, 1.38),
            rotation=(math.pi / 2, 0, 0),
        )
        frame = bpy.context.active_object
        frame.scale = (1.0, 1.0, 1.35)
        bpy.ops.object.transform_apply(scale=True)
        frame.data.materials.append(gold_mat)
        objs.append(frame)

    # Low Sweetheart Floral Altar Table in front of the Thrones (y = -1.05 -> Three +Z)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -1.15, 0.66))
    altar = bpy.context.active_object
    altar.scale = (2.8, 0.65, 0.46)
    bpy.ops.object.transform_apply(scale=True)
    altar.data.materials.append(ivory_mat)
    objs.append(altar)
    for ax in (-1.0, -0.35, 0.35, 1.0):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.18, location=(ax, -1.15, 0.96))
        af = bpy.context.active_object
        af.data.materials.append(rose_mat if ax in (-1.0, 0.35) else ivory_mat)
        objs.append(af)

    # Twin Stylized Golden Royal Elephants flanking the Dais
    for ex in (-4.8, 4.8):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.45, location=(ex, -0.3, 0.85))
        body = bpy.context.active_object
        body.scale = (0.8, 1.3, 0.95)
        bpy.ops.object.transform_apply(scale=True)
        body.data.materials.append(gold_mat)
        objs.append(body)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=10, radius=0.28, location=(ex, -0.85, 1.15))
        head = bpy.context.active_object
        head.data.materials.append(gold_mat)
        objs.append(head)

        objs.append(_add_cylinder_part(f"Trunk_{ex}", (ex, -1.08, 1.05), (ex, -1.28, 0.65), 0.08, gold_mat, segs=10))

    # Twin Brass Urli Bowls with glowing floating candles on front dais corners
    for ux in (-5.2, 5.2):
        bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.28, radius2=0.55, depth=0.38, location=(ux, -1.65, 0.38))
        urli = bpy.context.active_object
        urli.data.materials.append(gold_mat)
        objs.append(urli)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.10, location=(ux, -1.65, 0.60))
        candle = bpy.context.active_object
        candle.data.materials.append(flame_mat)
        objs.append(candle)

    return objs


def build_entrance_arch(
    gold_mat: bpy.types.Material,
    ivory_mat: bpy.types.Material,
    rose_mat: bpy.types.Material,
    flame_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Create a grand Indian wedding floral entrance archway with lanterns."""
    objs: list[bpy.types.Object] = []
    for sx in (-2.8, 2.8):
        objs.append(_add_cylinder_part(f"ArchPillar_{sx}", (sx, 0, 0), (sx, 0, 4.2), 0.22, gold_mat, segs=16))
        # Lantern at base
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx * 0.82, 0.4, 0.35))
        lant = bpy.context.active_object
        lant.scale = (0.36, 0.36, 0.65)
        bpy.ops.object.transform_apply(scale=True)
        lant.data.materials.append(flame_mat)
        objs.append(lant)

    # Top cornice + dense floral canopy
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 4.25))
    top = bpy.context.active_object
    top.scale = (6.4, 0.65, 0.45)
    bpy.ops.object.transform_apply(scale=True)
    top.data.materials.append(gold_mat)
    objs.append(top)

    for i in range(9):
        gx = -2.6 + i * 0.65
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.38, location=(gx, 0.2, 4.45))
        fl = bpy.context.active_object
        fl.data.materials.append(ivory_mat if i % 2 == 0 else rose_mat)
        objs.append(fl)

    return objs


def build_buffet_station(
    cloth_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    flame_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Create a draped catering/buffet station with chafing warmers."""
    objs: list[bpy.types.Object] = []
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.44))
    counter = bpy.context.active_object
    counter.scale = (1.1, 4.6, 0.88)
    bpy.ops.object.transform_apply(scale=True)
    counter.data.materials.append(cloth_mat)
    objs.append(counter)

    for cy in (-1.4, 0.0, 1.4):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.28, depth=0.24, location=(0, cy, 1.0))
        chafing = bpy.context.active_object
        chafing.data.materials.append(gold_mat)
        objs.append(chafing)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.14, location=(0, 2.0, 1.1))
    lamp = bpy.context.active_object
    lamp.data.materials.append(flame_mat)
    objs.append(lamp)
    return objs


def build_patio_heater(
    gold_mat: bpy.types.Material,
    flame_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Create a brass winter patio heater / warm lounge brazier."""
    objs: list[bpy.types.Object] = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.32, depth=0.12, location=(0, 0, 0.06))
    base = bpy.context.active_object
    base.data.materials.append(gold_mat)
    objs.append(base)

    objs.append(_add_cylinder_part("HeaterPole", (0, 0, 0.12), (0, 0, 2.2), 0.04, gold_mat, segs=12))

    bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.16, depth=0.45, location=(0, 0, 2.35))
    glow = bpy.context.active_object
    glow.data.materials.append(flame_mat)
    objs.append(glow)

    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.58, radius2=0.05, depth=0.22, location=(0, 0, 2.7))
    hood = bpy.context.active_object
    hood.data.materials.append(gold_mat)
    objs.append(hood)
    return objs


def build_wall_garland(
    gold_mat: bpy.types.Material,
    rose_mat: bpy.types.Material,
    ivory_mat: bpy.types.Material,
    coral_mat: bpy.types.Material,
    leaf_mat: bpy.types.Material,
    crimson_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Create a lush curved Indian wedding floral swag garland with hanging toran drops."""
    objs: list[bpy.types.Object] = []
    span = 4.6
    steps = 15
    mats = [ivory_mat, rose_mat, coral_mat]

    for i in range(steps):
        t = i / (steps - 1)  # 0..1
        x = (t - 0.5) * span
        # Catenary-like sag in the center
        sag = -0.65 * math.sin(math.pi * t)
        z = sag

        # Dense floral cluster along the swag
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.22 + 0.04 * (i % 2), location=(x, 0.0, z))
        fl = bpy.context.active_object
        fl.data.materials.append(mats[i % 3])
        objs.append(fl)

        # Foliage backing
        if i % 2 == 0:
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.20, location=(x, -0.06, z + 0.06))
            lf = bpy.context.active_object
            lf.data.materials.append(leaf_mat)
            objs.append(lf)

        # Hanging vertical floral toran drops every 3 steps
        if i in (2, 5, 7, 9, 12):
            drop_len = 3 if i == 7 else 2
            for d in range(1, drop_len + 1):
                bpy.ops.mesh.primitive_ico_sphere_add(
                    subdivisions=1,
                    radius=0.11 - d * 0.015,
                    location=(x, 0.02, z - d * 0.24),
                )
                dr = bpy.context.active_object
                dr.data.materials.append(ivory_mat if d % 2 == 1 else crimson_mat)
                objs.append(dr)

    # Gold rosette tie-backs at both ends
    for ex in (-span / 2, span / 2):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.16,
            minor_radius=0.04,
            location=(ex, 0.04, 0.0),
            rotation=(math.pi / 2, 0, 0),
        )
        tie = bpy.context.active_object
        tie.data.materials.append(gold_mat)
        objs.append(tie)

    return objs


def build_wall_flower_sconce(
    gold_mat: bpy.types.Material,
    rose_mat: bpy.types.Material,
    ivory_mat: bpy.types.Material,
    coral_mat: bpy.types.Material,
    leaf_mat: bpy.types.Material,
) -> list[bpy.types.Object]:
    """Create a mounted brass wall urn overflowing with lush wedding flowers."""
    objs: list[bpy.types.Object] = []

    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.12, radius2=0.28, depth=0.45, location=(0, 0.16, 0.0))
    urn = bpy.context.active_object
    urn.data.materials.append(gold_mat)
    objs.append(urn)

    blooms = [
        ((0.0, 0.22, 0.34), 0.20, ivory_mat),
        ((-0.18, 0.24, 0.28), 0.17, rose_mat),
        ((0.18, 0.24, 0.28), 0.17, coral_mat),
        ((0.0, 0.30, 0.24), 0.16, rose_mat),
        ((-0.12, 0.20, 0.44), 0.14, ivory_mat),
        ((0.12, 0.20, 0.44), 0.14, coral_mat),
        ((0.0, 0.26, 0.12), 0.18, leaf_mat),
        ((-0.24, 0.20, 0.18), 0.15, leaf_mat),
        ((0.24, 0.20, 0.18), 0.15, leaf_mat),
    ]
    for loc, rad, mat in blooms:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rad, location=loc)
        b = bpy.context.active_object
        b.data.materials.append(mat)
        objs.append(b)

    return objs


def main() -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    clear_scene()

    cloth_mat = make_material("IvorySilkCloth", (0.95, 0.90, 0.82, 1.0), metallic=0.0, roughness=0.78)
    gold_mat = make_material("ChampagneGold", (0.85, 0.72, 0.48, 1.0), metallic=0.92, roughness=0.22)
    cushion_mat = make_material("IvoryCushion", (0.96, 0.92, 0.86, 1.0), metallic=0.0, roughness=0.65)
    crystal_mat = make_material(
        "CrystalGlass",
        (0.98, 0.95, 0.90, 1.0),
        metallic=0.1,
        roughness=0.08,
        emission=(1.0, 0.86, 0.58, 1.0),
        emission_strength=0.45,
        alpha=0.82,
    )
    flame_mat = make_material(
        "CandleFlame",
        (1.0, 0.92, 0.72, 1.0),
        roughness=0.2,
        emission=(1.0, 0.84, 0.50, 1.0),
        emission_strength=4.5,
    )
    rose_mat = make_material("BlushRose", (0.91, 0.66, 0.58, 1.0), roughness=0.62)
    ivory_mat = make_material("IvoryPeony", (0.97, 0.92, 0.86, 1.0), roughness=0.62)
    coral_mat = make_material("TerracottaBloom", (0.82, 0.46, 0.39, 1.0), roughness=0.62)
    leaf_mat = make_material("EucalyptusLeaf", (0.35, 0.49, 0.39, 1.0), roughness=0.68)

    # 1. Round Table
    table_objs = build_round_table(cloth_mat, gold_mat)
    export_selected_glb(MODELS_DIR / "round-table.glb", table_objs)

    # 2. Chiavari Chair (offset in .blend so scene looks clean, exported centered)
    chair_objs = build_chiavari_chair(gold_mat, cushion_mat)
    export_selected_glb(MODELS_DIR / "chiavari-chair.glb", chair_objs)

    # 3. Floral Centerpiece
    center_objs = build_centerpiece(gold_mat, crystal_mat, rose_mat, ivory_mat, coral_mat, leaf_mat)
    export_selected_glb(MODELS_DIR / "centerpiece.glb", center_objs)

    # 4. Grand Chandelier
    chand_objs = build_chandelier(gold_mat, crystal_mat, flame_mat)
    export_selected_glb(MODELS_DIR / "chandelier.glb", chand_objs)

    # 5. Mandap Stage
    marble_mat = make_material("IvoryMarble", (0.94, 0.91, 0.86, 1.0), metallic=0.05, roughness=0.28)
    crimson_mat = make_material("RoyalBurgundy", (0.48, 0.09, 0.13, 1.0), metallic=0.0, roughness=0.68)
    mandap_objs = build_mandap_stage(marble_mat, gold_mat, crimson_mat, ivory_mat, rose_mat, coral_mat, leaf_mat, crystal_mat, flame_mat)
    export_selected_glb(MODELS_DIR / "mandap-stage.glb", mandap_objs)

    # 6. Grand Entrance Arch
    arch_objs = build_entrance_arch(gold_mat, ivory_mat, rose_mat, flame_mat)
    export_selected_glb(MODELS_DIR / "entrance-arch.glb", arch_objs)

    # 7. Buffet & Catering Station
    buffet_objs = build_buffet_station(cloth_mat, gold_mat, flame_mat)
    export_selected_glb(MODELS_DIR / "buffet-station.glb", buffet_objs)

    # 8. Winter Patio Heater
    heater_objs = build_patio_heater(gold_mat, flame_mat)
    export_selected_glb(MODELS_DIR / "patio-heater.glb", heater_objs)

    # 9. Wall Floral Garland
    garland_objs = build_wall_garland(gold_mat, rose_mat, ivory_mat, coral_mat, leaf_mat, crimson_mat)
    export_selected_glb(MODELS_DIR / "wall-garland.glb", garland_objs)

    # 10. Wall Flower Sconce
    sconce_objs = build_wall_flower_sconce(gold_mat, rose_mat, ivory_mat, coral_mat, leaf_mat)
    export_selected_glb(MODELS_DIR / "wall-flower-sconce.glb", sconce_objs)

    # Arrange preview in .blend file so opening milaap_ballroom.blend looks neat
    for obj in chair_objs:
        obj.location.x += 1.35
    for obj in center_objs:
        obj.location.z += 0.71
    for obj in chand_objs:
        obj.location.z += 3.5
    for obj in mandap_objs:
        obj.location.y -= 10.0
    for obj in arch_objs:
        obj.location.y += 10.0
    for obj in buffet_objs:
        obj.location.x -= 8.0
    for obj in heater_objs:
        obj.location.x += 4.5

    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_PATH))
    print(f"Exported GLBs to {MODELS_DIR} and saved {BLEND_PATH}")


if __name__ == "__main__":
    main()
