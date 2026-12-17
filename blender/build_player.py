"""
Blender 4.3+ script to generate a rigged, animated PS2-style Table Tennis player
and export editable .blend + player_p1.glb / player_p2.glb for Three.js.

Run headless:
  blender --background --python /home/nehemias/Proyectos/ping-pong/blender/build_player.py
"""

import json
import struct
import math
import os
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix, Quaternion

OUT_DIR_MODELS = "/home/nehemias/Proyectos/ping-pong/public/models"
OUT_BLEND = "/home/nehemias/Proyectos/ping-pong/blender/player.blend"
os.makedirs(OUT_DIR_MODELS, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, roughness=0.65, metallic=0.05):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


def create_loft_mesh(name, rings, mat, cap_bottom=True, cap_top=True, flat=True):
    """
    Creates a clean low-poly sculpted mesh by lofting elliptical/shaped rings.
    Each ring: (z, rx, ry, y_offset, segs) or (z, rx, ry, y_offset) with default segs=10.
    """
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    segs = 10
    ring_verts = []
    for r in rings:
        z, rx, ry, y_off = r[0], r[1], r[2], r[3]
        verts = []
        for i in range(segs):
            ang = (i / segs) * math.tau
            vx = math.cos(ang) * rx
            vy = math.sin(ang) * ry + y_off
            verts.append(bm.verts.new((vx, vy, z)))
        ring_verts.append(verts)

    for ri in range(len(ring_verts) - 1):
        r0 = ring_verts[ri]
        r1 = ring_verts[ri + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

    if cap_bottom and ring_verts:
        bm.faces.new(list(reversed(ring_verts[0])))
    if cap_top and ring_verts:
        bm.faces.new(ring_verts[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    for p in mesh.polygons:
        p.use_smooth = not flat

    obj.data.materials.append(mat)
    return obj


def create_box(name, size, loc, mat, rot=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    for p in mesh.polygons:
        p.use_smooth = False
    obj.data.materials.append(mat)
    return obj


def create_cyl(name, r1, r2, depth, segs, loc, mat, rot=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    obj.rotation_euler = rot
    for p in mesh.polygons:
        p.use_smooth = False
    obj.data.materials.append(mat)
    return obj


def create_joint(name, radius, loc, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=radius)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = loc
    for p in mesh.polygons:
        p.use_smooth = False
    obj.data.materials.append(mat)
    return obj


def create_bone_aligned_cyl(name, p_start, p_end, r_start, r_end, segs, mat):
    """Creates a cylinder/cone aligned exactly from p_start to p_end."""
    v0 = Vector(p_start)
    v1 = Vector(p_end)
    diff = v1 - v0
    length = diff.length
    mid = (v0 + v1) * 0.5
    q = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    obj = create_cyl(name, r_start, r_end, length, segs, mid, mat)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = q
    return obj


def create_basis_box(name, size, center, x_axis, y_axis, z_axis, mat):
    """Creates a box oriented cleanly by an orthonormal basis (x_axis, y_axis, z_axis)."""
    obj = create_box(name, size, center, mat)
    rot_m = Matrix((
        (x_axis.x, y_axis.x, z_axis.x),
        (x_axis.y, y_axis.y, z_axis.y),
        (x_axis.z, y_axis.z, z_axis.z),
    ))
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = rot_m.to_quaternion()
    return obj


def create_basis_cyl(name, r1, r2, depth, segs, center, axis_z, mat):
    """Creates a cylinder whose height axis aligns exactly with axis_z."""
    obj = create_cyl(name, r1, r2, depth, segs, center, mat)
    q = Vector((0, 0, 1)).rotation_difference(axis_z.normalized())
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = q
    return obj


def parent_to_bone(obj, arm_obj, bone_name):
    """Parents an object cleanly to a specific bone preserving exact world transform."""
    bpy.context.view_layer.update()
    world_mat = obj.matrix_world.copy()
    bone = arm_obj.data.bones[bone_name]
    bone_tail_world = arm_obj.matrix_world @ bone.matrix_local @ Matrix.Translation((0.0, bone.length, 0.0))
    obj.parent = arm_obj
    obj.parent_type = "BONE"
    obj.parent_bone = bone_name
    obj.matrix_parent_inverse = bone_tail_world.inverted()
    obj.matrix_basis = world_mat
    bpy.context.view_layer.update()


def build_armature():
    arm_data = bpy.data.armatures.new("PlayerRig")
    arm_obj = bpy.data.objects.new("PlayerRig", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = eb[parent]
        return b

    # Character faces -Y in Blender -> converts to +Z in Three.js glTF!
    # Height ~1.72m, feet at Z = 0.0
    add_bone("Root", (0, 0, 0.0), (0, 0, 0.25))
    add_bone("Pelvis", (0, 0, 0.88), (0, 0, 1.00), "Root")
    add_bone("Spine", (0, 0, 1.00), (0, 0, 1.24), "Pelvis")
    add_bone("Chest", (0, 0, 1.24), (0, 0, 1.46), "Spine")
    add_bone("Neck", (0, 0, 1.46), (0, 0, 1.54), "Chest")
    add_bone("Head", (0, 0, 1.54), (0, 0, 1.74), "Neck")

    # Right Playing Arm (-X in Blender -> -X in glTF -> player's right when facing table)
    # Natural relaxed table tennis ready posture: elbows bent ~95 deg, forearms forward
    b_uar = add_bone("UpperArm.R", (-0.21, 0.00, 1.38), (-0.30, -0.07, 1.13), "Chest")
    b_fr = add_bone("Forearm.R", (-0.30, -0.07, 1.13), (-0.25, -0.32, 1.10), "UpperArm.R")
    b_hr = add_bone("Hand.R", (-0.25, -0.32, 1.10), (-0.25, -0.42, 1.10), "Forearm.R")
    b_uar.align_roll(Vector((0, 0, 1)))
    b_fr.align_roll(Vector((0, 0, 1)))
    b_hr.align_roll(Vector((0, 0, 1)))

    # Left Balance / Toss Arm (+X in Blender)
    b_ual = add_bone("UpperArm.L", (0.21, 0.00, 1.38), (0.30, -0.07, 1.13), "Chest")
    b_fl = add_bone("Forearm.L", (0.30, -0.07, 1.13), (0.24, -0.30, 1.11), "UpperArm.L")
    b_hl = add_bone("Hand.L", (0.24, -0.30, 1.11), (0.21, -0.39, 1.12), "Forearm.L")
    b_ual.align_roll(Vector((0, 0, 1)))
    b_fl.align_roll(Vector((0, 0, 1)))
    b_hl.align_roll(Vector((0, 0, 1)))

    # Legs
    add_bone("Thigh.R", (-0.11, 0.0, 0.88), (-0.13, -0.02, 0.46), "Pelvis")
    add_bone("Shin.R", (-0.13, -0.02, 0.46), (-0.13, 0.02, 0.08), "Thigh.R")
    add_bone("Foot.R", (-0.13, 0.02, 0.08), (-0.13, -0.14, 0.04), "Shin.R")

    add_bone("Thigh.L", (0.11, 0.0, 0.88), (0.13, -0.02, 0.46), "Pelvis")
    add_bone("Shin.L", (0.13, -0.02, 0.46), (0.13, 0.02, 0.08), "Thigh.L")
    add_bone("Foot.L", (0.13, 0.02, 0.08), (0.13, -0.14, 0.04), "Shin.L")

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def build_character_meshes(arm_obj, kit):
    mat_jersey = make_mat("Jersey", kit["jersey"], roughness=0.72)
    mat_accent = make_mat("Accent", kit["accent"], roughness=0.58)
    mat_shorts = make_mat("Shorts", kit["shorts"], roughness=0.82)
    mat_skin = make_mat("Skin", kit["skin"], roughness=0.68)
    mat_hair = make_mat("Hair", kit["hair"], roughness=0.82)
    mat_shoe = make_mat("Shoe", kit["shoe"], roughness=0.55)
    mat_sole = make_mat("Sole", (0.92, 0.92, 0.88, 1.0), roughness=0.75)
    mat_wood = make_mat("Wood", (0.68, 0.46, 0.25, 1.0), roughness=0.65)
    mat_rubber_r = make_mat("RubberRed", kit["rubber_front"], roughness=0.45)
    mat_rubber_b = make_mat("RubberBlack", kit["rubber_back"], roughness=0.5)

    # 1. Pelvis / Shorts Waist (sculpted low-poly)
    pelvis_mesh = create_loft_mesh(
        "PelvisMesh",
        [
            (0.80, 0.165, 0.115, 0.0),
            (0.90, 0.175, 0.125, 0.0),
            (1.01, 0.155, 0.110, 0.0),
        ],
        mat_shorts,
    )
    parent_to_bone(pelvis_mesh, arm_obj, "Pelvis")

    # 2. Spine / Lower Jersey
    spine_mesh = create_loft_mesh(
        "SpineMesh",
        [
            (0.98, 0.155, 0.105, 0.0),
            (1.12, 0.170, 0.118, -0.005),
            (1.25, 0.195, 0.130, -0.008),
        ],
        mat_jersey,
    )
    parent_to_bone(spine_mesh, arm_obj, "Spine")

    # 3. Chest / Athletic Shoulders + Stripe + Collar
    chest_mesh = create_loft_mesh(
        "ChestMesh",
        [
            (1.22, 0.192, 0.128, -0.006),
            (1.34, 0.230, 0.138, -0.008),
            (1.43, 0.225, 0.125, -0.004),
            (1.47, 0.110, 0.085, 0.0),
        ],
        mat_jersey,
    )
    parent_to_bone(chest_mesh, arm_obj, "Chest")

    collar = create_loft_mesh(
        "Collar",
        [(1.44, 0.095, 0.085, 0.0), (1.49, 0.082, 0.075, 0.0)],
        mat_accent,
    )
    parent_to_bone(collar, arm_obj, "Chest")

    chest_stripe = create_loft_mesh(
        "ChestStripe",
        [
            (1.30, 0.222, 0.142, -0.008),
            (1.36, 0.236, 0.145, -0.008),
        ],
        mat_accent,
        cap_bottom=False,
        cap_top=False,
    )
    parent_to_bone(chest_stripe, arm_obj, "Chest")

    # 4. Neck & Sculpted PS2 Head + Hair + Headband
    neck = create_cyl("NeckMesh", 0.056, 0.048, 0.10, 8, (0, 0, 1.50), mat_skin)
    parent_to_bone(neck, arm_obj, "Neck")

    head_mesh = create_loft_mesh(
        "HeadMesh",
        [
            (1.52, 0.058, 0.068, -0.015),  # Chin / Jaw
            (1.58, 0.082, 0.095, -0.012),  # Cheekbones
            (1.65, 0.092, 0.105, -0.004),  # Forehead
            (1.72, 0.084, 0.096, 0.004),   # Crown
            (1.75, 0.045, 0.050, 0.004),   # Top
        ],
        mat_skin,
    )
    parent_to_bone(head_mesh, arm_obj, "Head")

    nose = create_box("Nose", (0.028, 0.032, 0.042), (0, -0.105, 1.605), mat_skin, rot=(0.25, 0, 0))
    parent_to_bone(nose, arm_obj, "Head")

    hair_cap = create_loft_mesh(
        "HairMesh",
        [
            (1.66, 0.097, 0.110, 0.006),
            (1.73, 0.096, 0.108, 0.008),
            (1.775, 0.058, 0.068, 0.004),
        ],
        mat_hair,
    )
    parent_to_bone(hair_cap, arm_obj, "Head")

    headband = create_loft_mesh(
        "Headband",
        [(1.655, 0.098, 0.111, -0.002), (1.688, 0.098, 0.111, -0.002)],
        mat_accent,
        cap_bottom=False,
        cap_top=False,
    )
    parent_to_bone(headband, arm_obj, "Head")

    # 5. Arms (Right playing arm + Left balance arm), aligned 1:1 with bones!
    def build_arm(suffix):
        b_upper = arm_obj.data.bones[f"UpperArm{suffix}"]
        b_fore = arm_obj.data.bones[f"Forearm{suffix}"]
        p_sh = b_upper.head_local.copy()
        p_el = b_upper.tail_local.copy()
        p_wr = b_fore.tail_local.copy()

        # Shoulder sphere cap to seamlessly blend arm into jersey chest
        sh_cap = create_joint(f"ShoulderCap{suffix}", 0.068, p_sh, mat_jersey)
        parent_to_bone(sh_cap, arm_obj, f"UpperArm{suffix}")

        # Short sleeve (upper 45% of upper arm)
        p_sleeve_end = p_sh.lerp(p_el, 0.48)
        sleeve = create_bone_aligned_cyl(f"Sleeve{suffix}", p_sh, p_sleeve_end, 0.068, 0.060, 8, mat_jersey)
        parent_to_bone(sleeve, arm_obj, f"UpperArm{suffix}")

        # Bare upper arm (from inside sleeve down to elbow)
        p_uarm_start = p_sh.lerp(p_el, 0.36)
        uarm = create_bone_aligned_cyl(f"UpperArmMesh{suffix}", p_uarm_start, p_el, 0.052, 0.044, 8, mat_skin)
        parent_to_bone(uarm, arm_obj, f"UpperArm{suffix}")

        # Elbow joint sphere so bends never show gaps
        elbow = create_joint(f"Elbow{suffix}", 0.044, p_el, mat_skin)
        parent_to_bone(elbow, arm_obj, f"UpperArm{suffix}")

        # Forearm (aligned exactly from elbow to wrist)
        fore = create_bone_aligned_cyl(f"ForearmMesh{suffix}", p_el, p_wr, 0.043, 0.033, 8, mat_skin)
        parent_to_bone(fore, arm_obj, f"Forearm{suffix}")

        # Wristband cleanly wrapped near the wrist
        p_wb0 = p_el.lerp(p_wr, 0.80)
        p_wb1 = p_el.lerp(p_wr, 0.96)
        wrist = create_bone_aligned_cyl(f"Wristband{suffix}", p_wb0, p_wb1, 0.039, 0.038, 8, mat_accent)
        parent_to_bone(wrist, arm_obj, f"Forearm{suffix}")

        # Wrist joint sphere so wrist flexion never shows gaps
        w_joint = create_joint(f"WristJoint{suffix}", 0.032, p_wr, mat_skin)
        parent_to_bone(w_joint, arm_obj, f"Forearm{suffix}")

    build_arm(".R")
    build_arm(".L")

    # Left Hand (open athletic balance / ball-toss hand parented to Hand.L)
    b_hl = arm_obj.data.bones["Hand.L"]
    wl = b_hl.head_local.copy()
    hl_dir = (b_hl.tail_local - b_hl.head_local).normalized()
    hl_up = Vector((0, 0, 1))
    hl_side = hl_dir.cross(hl_up).normalized()
    hl_up = hl_side.cross(hl_dir).normalized()

    palm_l = create_basis_box("PalmL", (0.026, 0.068, 0.052), wl + hl_dir * 0.038, hl_side, hl_dir, hl_up, mat_skin)
    parent_to_bone(palm_l, arm_obj, "Hand.L")

    fingers_l = create_basis_box(
        "FingersL", (0.022, 0.052, 0.048), wl + hl_dir * 0.084 + hl_up * 0.004, hl_side, hl_dir, hl_up, mat_skin
    )
    parent_to_bone(fingers_l, arm_obj, "Hand.L")

    thumb_l = create_basis_box(
        "ThumbL", (0.020, 0.042, 0.020), wl + hl_dir * 0.048 + hl_up * 0.030 - hl_side * 0.012, hl_side, hl_dir, hl_up, mat_skin
    )
    parent_to_bone(thumb_l, arm_obj, "Hand.L")

    # Right Hand + Authentic Shakehand Grip Table Tennis Paddle (all parented to Hand.R!)
    wr = arm_obj.data.bones["Hand.R"].head_local.copy()

    # Orthonormal paddle frame in rest (ready) pose:
    # u_handle: handle -> blade center (points diagonally inward-left, forward, slightly up)
    # n_forehand: forehand rubber normal (red face, pointing mostly forward toward the table, slightly closed)
    # b_side: across the blade width (top-to-bottom edge of blade)
    u_handle = Vector((0.74, -0.48, 0.47)).normalized()
    n_hint = Vector((0.0, -1.0, -0.14)).normalized()
    n_forehand = (n_hint - u_handle * n_hint.dot(u_handle)).normalized()
    b_side = u_handle.cross(n_forehand).normalized()

    # Paddle geometry (ITTF proportions: handle ~9.2cm, blade radius 8.0cm, total reach ~17cm from wrist)
    p_h0 = wr + u_handle * -0.008 - b_side * 0.010
    p_h1 = p_h0 + u_handle * 0.094
    p_neck = p_h1 + u_handle * 0.014
    p_blade = p_h1 + u_handle * 0.084

    # Flared wooden handle (slightly wider at base)
    p_handle = create_bone_aligned_cyl("PaddleHandle", p_h0, p_h1, 0.016, 0.013, 8, mat_wood)
    parent_to_bone(p_handle, arm_obj, "Hand.R")

    # Blade neck bridge (flares cleanly from handle into blade disc)
    p_neck_mesh = create_basis_box("PaddleNeck", (0.036, 0.028, 0.010), p_neck, b_side, u_handle, n_forehand, mat_wood)
    parent_to_bone(p_neck_mesh, arm_obj, "Hand.R")

    # Wooden blade core
    blade_r = 0.082
    p_blade_mesh = create_basis_cyl("PaddleBlade", blade_r, blade_r, 0.008, 16, p_blade, n_forehand, mat_wood)
    parent_to_bone(p_blade_mesh, arm_obj, "Hand.R")

    # Forehand rubber (+n_forehand side)
    p_red = create_basis_cyl(
        "PaddleRed", blade_r - 0.002, blade_r - 0.002, 0.003, 16, p_blade + n_forehand * 0.0055, n_forehand, mat_rubber_r
    )
    parent_to_bone(p_red, arm_obj, "Hand.R")

    # Backhand rubber (-n_forehand side)
    p_blk = create_basis_cyl(
        "PaddleBlack", blade_r - 0.002, blade_r - 0.002, 0.003, 16, p_blade - n_forehand * 0.0055, n_forehand, mat_rubber_b
    )
    parent_to_bone(p_blk, arm_obj, "Hand.R")

    # Sculpted Right Hand wrapping the handle in a true SHAKEHAND GRIP:
    # 1) Palm heel bridging wrist to handle base (on backhand/outer side of handle)
    palm_r = create_basis_box(
        "PalmR",
        (0.056, 0.068, 0.032),
        p_h0 + u_handle * 0.038 + b_side * 0.014 - n_forehand * 0.014,
        b_side,
        u_handle,
        n_forehand,
        mat_skin,
    )
    parent_to_bone(palm_r, arm_obj, "Hand.R")

    # 2) Three curled fingers (middle, ring, pinky) wrapping tightly around the front & underside of handle
    fingers_r = create_basis_box(
        "FingersR",
        (0.044, 0.056, 0.030),
        p_h0 + u_handle * 0.044 - b_side * 0.012 + n_forehand * 0.012,
        b_side,
        u_handle,
        n_forehand,
        mat_skin,
    )
    parent_to_bone(fingers_r, arm_obj, "Hand.R")

    # 3) Thumb resting firmly on the FOREHAND rubber base (+n_forehand)
    thumb_dir = (u_handle * 0.85 - b_side * 0.52).normalized()
    thumb_side = thumb_dir.cross(n_forehand).normalized()
    thumb_r = create_basis_box(
        "ThumbR",
        (0.019, 0.054, 0.018),
        p_h1 + u_handle * 0.014 + b_side * 0.016 + n_forehand * 0.015,
        thumb_side,
        thumb_dir,
        n_forehand,
        mat_skin,
    )
    parent_to_bone(thumb_r, arm_obj, "Hand.R")

    # 4) Extended index finger resting along the BACKHAND rubber base (-n_forehand) — iconic shakehand grip!
    idx_dir = (u_handle * 0.35 - b_side * 0.94).normalized()
    idx_side = idx_dir.cross(n_forehand).normalized()
    index_r = create_basis_box(
        "IndexFingerR",
        (0.016, 0.068, 0.015),
        p_h1 + u_handle * 0.022 - b_side * 0.010 - n_forehand * 0.014,
        idx_side,
        idx_dir,
        n_forehand,
        mat_skin,
    )
    parent_to_bone(index_r, arm_obj, "Hand.R")

    # 6. Legs & Chunky Sculpted PS2 Sneakers
    for side_sign, suffix in [(-1, ".R"), (1, ".L")]:
        x_hip = side_sign * 0.115
        x_kn = side_sign * 0.13

        # Shorts leg + Thigh
        short_leg = create_cyl(
            f"ShortsLeg{suffix}",
            0.088,
            0.095,
            0.24,
            8,
            (x_hip, -0.01, 0.72),
            mat_shorts,
        )
        parent_to_bone(short_leg, arm_obj, f"Thigh{suffix}")

        thigh = create_cyl(
            f"ThighMesh{suffix}",
            0.068,
            0.076,
            0.22,
            8,
            (x_kn, -0.015, 0.56),
            mat_skin,
        )
        parent_to_bone(thigh, arm_obj, f"Thigh{suffix}")

        # Knee joint sphere to seal leg bends cleanly
        knee = create_joint(f"Knee{suffix}", 0.068, (x_kn, -0.015, 0.46), mat_skin)
        parent_to_bone(knee, arm_obj, f"Thigh{suffix}")

        # Calf + Sock
        calf = create_cyl(
            f"CalfMesh{suffix}",
            0.044,
            0.062,
            0.28,
            8,
            (x_kn, 0.0, 0.31),
            mat_skin,
        )
        parent_to_bone(calf, arm_obj, f"Shin{suffix}")

        sock = create_cyl(
            f"Sock{suffix}",
            0.046,
            0.048,
            0.12,
            8,
            (x_kn, 0.01, 0.14),
            mat_sole,
        )
        parent_to_bone(sock, arm_obj, f"Shin{suffix}")

        # Sneaker upper + white rubber sole
        shoe = create_box(f"Shoe{suffix}", (0.105, 0.23, 0.075), (x_kn, -0.045, 0.055), mat_shoe)
        parent_to_bone(shoe, arm_obj, f"Foot{suffix}")

        sole = create_box(f"Sole{suffix}", (0.112, 0.242, 0.024), (x_kn, -0.045, 0.012), mat_sole)
        parent_to_bone(sole, arm_obj, f"Foot{suffix}")


def deg(x, y, z):
    return Euler((math.radians(x), math.radians(y), math.radians(z)), "XYZ")


def key_pose(arm_obj, frame, poses, pelvis_loc=None):
    pb = arm_obj.pose.bones
    if pelvis_loc is not None:
        pb["Pelvis"].location = Vector(pelvis_loc)
        pb["Pelvis"].keyframe_insert(data_path="location", frame=frame)
    for bname, rot_deg in poses.items():
        b = pb[bname]
        b.rotation_mode = "XYZ"
        b.rotation_euler = deg(*rot_deg)
        b.keyframe_insert(data_path="rotation_euler", frame=frame)


def build_animations(arm_obj):
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")

    for b in arm_obj.pose.bones:
        b.rotation_mode = "XYZ"

    arm_obj.animation_data_create()

    def make_action(name, frame_end, key_fn):
        act = bpy.data.actions.new(name=name)
        arm_obj.animation_data.action = act
        # Reset pose
        for b in arm_obj.pose.bones:
            b.location = (0, 0, 0)
            b.rotation_euler = (0, 0, 0)
        key_fn()
        # Push to NLA track so glTF exports all animations cleanly!
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 1, act)
        strip.action_frame_start = 1
        strip.action_frame_end = frame_end
        arm_obj.animation_data.action = None

    # Base athletic ready stance
    READY = {
        "Pelvis": (10, 0, 0),
        "Spine": (12, 0, 0),
        "Chest": (8, 0, 0),
        "Head": (-18, 0, 0),
        "Thigh.R": (-22, 0, 6),
        "Shin.R": (30, 0, 0),
        "Foot.R": (-10, 0, 0),
        "Thigh.L": (-22, 0, -6),
        "Shin.L": (30, 0, 0),
        "Foot.L": (-10, 0, 0),
        "UpperArm.R": (-14, 0, -10),
        "Forearm.R": (-16, 0, 8),
        "Hand.R": (0, 0, 0),
        "UpperArm.L": (-16, 0, 12),
        "Forearm.L": (-20, 0, -10),
    }

    # 1. Idle (24 frames, looping athletic bounce)
    def anim_idle():
        key_pose(arm_obj, 1, READY, (0, 0, -0.05))
        mid = dict(READY)
        mid["Spine"] = (16, 0, 0)
        mid["Thigh.R"] = (-28, 0, 7)
        mid["Shin.R"] = (38, 0, 0)
        mid["Thigh.L"] = (-28, 0, -7)
        mid["Shin.L"] = (38, 0, 0)
        mid["UpperArm.R"] = (-10, 0, -14)
        key_pose(arm_obj, 12, mid, (0, 0, -0.09))
        key_pose(arm_obj, 24, READY, (0, 0, -0.05))

    make_action("Idle", 24, anim_idle)

    # 2. MoveLeft (16 frames lateral sidestep)
    def anim_move_left():
        p1 = dict(READY, Pelvis=(12, 0, -8), Thigh_R=None)
        p1.pop("Thigh_R", None)
        p1["Thigh.L"] = (-32, 0, -24)
        p1["Shin.L"] = (42, 0, 0)
        p1["Thigh.R"] = (-18, 0, 12)
        p1["Shin.R"] = (24, 0, 0)
        p1["Spine"] = (14, 6, -6)

        p2 = dict(READY, Pelvis=(10, 0, -4))
        p2["Thigh.L"] = (-16, 0, -6)
        p2["Shin.L"] = (22, 0, 0)
        p2["Thigh.R"] = (-30, 0, -8)
        p2["Shin.R"] = (38, 0, 0)
        p2["Spine"] = (12, 4, -4)

        key_pose(arm_obj, 1, p1, (0, 0, -0.08))
        key_pose(arm_obj, 8, p2, (0, 0, -0.03))
        key_pose(arm_obj, 16, p1, (0, 0, -0.08))

    make_action("MoveLeft", 16, anim_move_left)

    # 3. MoveRight (16 frames lateral sidestep)
    def anim_move_right():
        p1 = dict(READY, Pelvis=(12, 0, 8))
        p1["Thigh.R"] = (-32, 0, 24)
        p1["Shin.R"] = (42, 0, 0)
        p1["Thigh.L"] = (-18, 0, -12)
        p1["Shin.L"] = (24, 0, 0)
        p1["Spine"] = (14, -6, 6)

        p2 = dict(READY, Pelvis=(10, 0, 4))
        p2["Thigh.R"] = (-16, 0, 6)
        p2["Shin.R"] = (22, 0, 0)
        p2["Thigh.L"] = (-30, 0, 8)
        p2["Shin.L"] = (38, 0, 0)
        p2["Spine"] = (12, -4, 4)

        key_pose(arm_obj, 1, p1, (0, 0, -0.08))
        key_pose(arm_obj, 8, p2, (0, 0, -0.03))
        key_pose(arm_obj, 16, p1, (0, 0, -0.08))

    make_action("MoveRight", 16, anim_move_right)

    # 4. ForehandCharge (deep Rockstar athletic coil)
    FH_COIL = dict(READY)
    FH_COIL.update({
        "Pelvis": (14, -22, 6),
        "Spine": (18, -24, 8),
        "Chest": (10, -26, 6),
        "Head": (-20, 44, -6),
        "UpperArm.R": (28, -24, -36),
        "Forearm.R": (-10, 12, -16),
        "Hand.R": (10, 0, -12),
        "UpperArm.L": (-36, 18, 18),
        "Forearm.L": (-34, 0, -18),
        "Thigh.R": (-34, 0, 12),
        "Shin.R": (46, 0, 0),
    })

    def anim_fh_charge():
        key_pose(arm_obj, 1, READY, (0, 0, -0.06))
        key_pose(arm_obj, 12, FH_COIL, (0, 0, -0.11))

    make_action("ForehandCharge", 12, anim_fh_charge)

    # 5. ForehandSwing (explosive whip + follow-through facing table!)
    FH_HIT = dict(READY)
    FH_HIT.update({
        "Pelvis": (10, 14, -4),
        "Spine": (8, 16, -5),
        "Chest": (4, 18, -4),
        "Head": (-14, -36, 4),
        "UpperArm.R": (-56, 32, 18),
        "Forearm.R": (-38, 22, 24),
        "Hand.R": (-14, 10, 14),
        "UpperArm.L": (8, -16, 24),
        "Thigh.L": (-30, 0, -10),
        "Shin.L": (38, 0, 0),
    })

    def anim_fh_swing():
        key_pose(arm_obj, 1, FH_COIL, (0, 0, -0.11))
        key_pose(arm_obj, 6, FH_HIT, (0, -0.08, -0.04))
        key_pose(arm_obj, 14, READY, (0, 0, -0.05))

    make_action("ForehandSwing", 14, anim_fh_swing)

    # 6. BackhandCharge (tuck across waist/chest)
    BH_COIL = dict(READY)
    BH_COIL.update({
        "Pelvis": (16, 14, -4),
        "Spine": (20, 18, -4),
        "Chest": (12, 18, -4),
        "Head": (-22, -28, 4),
        "UpperArm.R": (-28, 42, 34),
        "Forearm.R": (-48, 22, 38),
        "Hand.R": (0, -18, 14),
        "Thigh.L": (-32, 0, -10),
        "Shin.L": (44, 0, 0),
    })

    def anim_bh_charge():
        key_pose(arm_obj, 1, READY, (0, 0, -0.06))
        key_pose(arm_obj, 12, BH_COIL, (0, 0, -0.10))

    make_action("BackhandCharge", 12, anim_bh_charge)

    # 7. BackhandSwing (crisp outward snap)
    BH_HIT = dict(READY)
    BH_HIT.update({
        "Pelvis": (10, -16, 4),
        "Spine": (8, -20, 6),
        "Chest": (4, -22, 6),
        "Head": (-14, 34, -4),
        "UpperArm.R": (-54, -28, -32),
        "Forearm.R": (-8, -24, -24),
        "Hand.R": (-10, 18, -12),
        "Thigh.R": (-30, 0, 10),
        "Shin.R": (38, 0, 0),
    })

    def anim_bh_swing():
        key_pose(arm_obj, 1, BH_COIL, (0, 0, -0.10))
        key_pose(arm_obj, 6, BH_HIT, (0, -0.06, -0.04))
        key_pose(arm_obj, 14, READY, (0, 0, -0.05))

    make_action("BackhandSwing", 14, anim_bh_swing)

    # 8. Serve (toss with left arm + crisp right strike)
    SERVE_TOSS = dict(READY)
    SERVE_TOSS.update({
        "Spine": (10, -16, 0),
        "Chest": (6, -18, 0),
        "UpperArm.L": (-58, 0, 8),
        "Forearm.L": (-28, 0, 0),
        "UpperArm.R": (18, -18, -24),
    })

    def anim_serve():
        key_pose(arm_obj, 1, READY, (0, 0, -0.06))
        key_pose(arm_obj, 7, SERVE_TOSS, (0, 0, -0.03))
        key_pose(arm_obj, 13, FH_HIT, (0, -0.06, -0.05))
        key_pose(arm_obj, 20, READY, (0, 0, -0.05))

    make_action("Serve", 20, anim_serve)

    bpy.ops.object.mode_set(mode="OBJECT")


# Basis conversion matrix: Blender (X right, Y forward-back, Z up) -> glTF (X right, Y up, Z forward)
# Mapping: (x, y, z)_blender -> (x, z, -y)_gltf
CONV_MAT = Matrix((
    (1.0, 0.0,  0.0, 0.0),
    (0.0, 0.0,  1.0, 0.0),
    (0.0, -1.0, 0.0, 0.0),
    (0.0, 0.0,  0.0, 1.0),
))
CONV_INV = CONV_MAT.inverted()


def mat_to_gltf(m):
    return CONV_MAT @ m @ CONV_INV


def decompose_gltf_trs(m):
    loc, rot, sca = m.decompose()
    # glTF quaternion order is [x, y, z, w]
    return (
        [float(loc.x), float(loc.y), float(loc.z)],
        [float(rot.x), float(rot.y), float(rot.z), float(rot.w)],
        [float(sca.x), float(sca.y), float(sca.z)],
    )


def export_pure_glb(arm_obj, glb_path, fps=24.0):
    """
    Pure-Python glTF 2.0 (.glb) exporter for hierarchical bone-rigged meshes + NLA animations.
    Requires zero external packages (works even when Blender's Python lacks numpy).
    """
    bin_buf = bytearray()
    buffer_views = []
    accessors = []

    def add_buffer(raw_bytes, target=None):
        while len(bin_buf) % 4 != 0:
            bin_buf.append(0)
        offset = len(bin_buf)
        bin_buf.extend(raw_bytes)
        bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(raw_bytes)}
        if target is not None:
            bv["target"] = target
        idx = len(buffer_views)
        buffer_views.append(bv)
        return idx

    def add_accessor(bv_idx, comp_type, count, acc_type, min_v=None, max_v=None):
        acc = {
            "bufferView": bv_idx,
            "componentType": comp_type,
            "count": count,
            "type": acc_type,
        }
        if min_v is not None:
            acc["min"] = min_v
        if max_v is not None:
            acc["max"] = max_v
        idx = len(accessors)
        accessors.append(acc)
        return idx

    # 1. Materials
    materials = []
    mat_index = {}
    for mat in bpy.data.materials:
        bsdf = mat.node_tree.nodes.get("Principled BSDF") if mat.use_nodes else None
        if bsdf:
            c = bsdf.inputs["Base Color"].default_value
            rgba = [float(c[0]), float(c[1]), float(c[2]), float(c[3])]
            rough = float(bsdf.inputs["Roughness"].default_value)
            metal = float(bsdf.inputs["Metallic"].default_value)
        else:
            rgba, rough, metal = [0.8, 0.8, 0.8, 1.0], 0.7, 0.0
        mat_index[mat.name] = len(materials)
        materials.append({
            "name": mat.name,
            "pbrMetallicRoughness": {
                "baseColorFactor": rgba,
                "metallicFactor": metal,
                "roughnessFactor": rough,
            },
        })

    # 2. Build bone node hierarchy in rest pose (mute ALL NLA tracks first so rest pose is 100% clean!)
    bpy.context.view_layer.objects.active = arm_obj
    arm_obj.animation_data.action = None
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = True
    for pb in arm_obj.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()

    nodes = []
    bone_node_idx = {}
    bone_rest_world = {}

    for b in arm_obj.data.bones:
        bone_rest_world[b.name] = arm_obj.matrix_world @ b.matrix_local
        bone_node_idx[b.name] = len(nodes)
        nodes.append({"name": b.name, "children": []})

    root_nodes = []
    for b in arm_obj.data.bones:
        idx = bone_node_idx[b.name]
        if b.parent:
            p_idx = bone_node_idx[b.parent.name]
            nodes[p_idx]["children"].append(idx)
            local_m = bone_rest_world[b.parent.name].inverted() @ bone_rest_world[b.name]
        else:
            root_nodes.append(idx)
            local_m = bone_rest_world[b.name]

        t, r, s = decompose_gltf_trs(mat_to_gltf(local_m))
        nodes[idx]["translation"] = t
        nodes[idx]["rotation"] = r
        nodes[idx]["scale"] = s

    # 3. Export each mesh object attached to its parent bone
    meshes = []
    depsgraph = bpy.context.evaluated_depsgraph_get()

    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        if obj.parent != arm_obj or obj.parent_type != "BONE":
            continue

        bname = obj.parent_bone
        p_idx = bone_node_idx[bname]

        # Local transform of mesh relative to parent bone rest matrix
        local_m = bone_rest_world[bname].inverted() @ obj.matrix_world
        t, r, s = decompose_gltf_trs(mat_to_gltf(local_m))

        # Triangulate flat-shaded geometry (per-face vertices so flat normals are crisp!)
        eval_obj = obj.evaluated_get(depsgraph)
        me = eval_obj.to_mesh()
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.normal_update()

        pos_bytes = bytearray()
        norm_bytes = bytearray()
        idx_bytes = bytearray()
        v_count = 0
        min_p = [1e9, 1e9, 1e9]
        max_p = [-1e9, -1e9, -1e9]

        for f in bm.faces:
            fn = CONV_MAT.to_3x3() @ f.normal
            fn.normalize()
            for loop in f.loops:
                co = CONV_MAT @ loop.vert.co
                pos_bytes.extend(struct.pack("<fff", co.x, co.y, co.z))
                norm_bytes.extend(struct.pack("<fff", fn.x, fn.y, fn.z))
                idx_bytes.extend(struct.pack("<I", v_count))
                for k, val in enumerate((co.x, co.y, co.z)):
                    if val < min_p[k]:
                        min_p[k] = float(val)
                    if val > max_p[k]:
                        max_p[k] = float(val)
                v_count += 1

        bm.free()
        eval_obj.to_mesh_clear()

        pos_bv = add_buffer(pos_bytes, 34962)
        norm_bv = add_buffer(norm_bytes, 34962)
        idx_bv = add_buffer(idx_bytes, 34963)

        pos_acc = add_accessor(pos_bv, 5126, v_count, "VEC3", min_p, max_p)
        norm_acc = add_accessor(norm_bv, 5126, v_count, "VEC3")
        idx_acc = add_accessor(idx_bv, 5125, v_count, "SCALAR")

        mat_i = mat_index[obj.data.materials[0].name] if obj.data.materials else 0
        mesh_idx = len(meshes)
        meshes.append({
            "name": obj.name,
            "primitives": [{
                "attributes": {"POSITION": pos_acc, "NORMAL": norm_acc},
                "indices": idx_acc,
                "material": mat_i,
            }],
        })

        node_idx = len(nodes)
        nodes.append({
            "name": obj.name,
            "mesh": mesh_idx,
            "translation": t,
            "rotation": r,
            "scale": s,
        })
        nodes[p_idx]["children"].append(node_idx)

    # Remove empty children lists
    for n in nodes:
        if "children" in n and not n["children"]:
            del n["children"]

    # 4. Bake all NLA tracks into glTF 2.0 animations!
    # Ensure meshes are exported from clean rest pose (above)
    animations = []
    # Mute all tracks first
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = True

    for tr in arm_obj.animation_data.nla_tracks:
        if not tr.strips:
            continue
        strip = tr.strips[0]
        f_start = int(strip.action_frame_start)
        f_end = int(strip.action_frame_end)
        tr.mute = False

        times = []
        bone_t = {b.name: [] for b in arm_obj.data.bones}
        bone_r = {b.name: [] for b in arm_obj.data.bones}

        for f in range(f_start, f_end + 1):
            bpy.context.scene.frame_set(f)
            bpy.context.view_layer.update()
            times.append((f - f_start) / fps)

            pose_world = {pb.name: arm_obj.matrix_world @ pb.matrix for pb in arm_obj.pose.bones}
            for pb in arm_obj.pose.bones:
                if pb.parent:
                    local_m = pose_world[pb.parent.name].inverted() @ pose_world[pb.name]
                else:
                    local_m = pose_world[pb.name]
                t, r, _ = decompose_gltf_trs(mat_to_gltf(local_m))
                bone_t[pb.name].append(t)
                bone_r[pb.name].append(r)

        tr.mute = True

        time_bytes = struct.pack(f"<{len(times)}f", *times)
        time_bv = add_buffer(time_bytes)
        time_acc = add_accessor(time_bv, 5126, len(times), "SCALAR", [times[0]], [times[-1]])

        channels = []
        samplers = []
        for b in arm_obj.data.bones:
            n_idx = bone_node_idx[b.name]
            # Rotation channel
            r_flat = [v for q in bone_r[b.name] for v in q]
            r_bv = add_buffer(struct.pack(f"<{len(r_flat)}f", *r_flat))
            r_acc = add_accessor(r_bv, 5126, len(times), "VEC4")
            s_idx = len(samplers)
            samplers.append({"input": time_acc, "interpolation": "LINEAR", "output": r_acc})
            channels.append({"sampler": s_idx, "target": {"node": n_idx, "path": "rotation"}})

            # Translation channel (needed for Pelvis bounce / lunge)
            t_flat = [v for p in bone_t[b.name] for v in p]
            t_bv = add_buffer(struct.pack(f"<{len(t_flat)}f", *t_flat))
            t_acc = add_accessor(t_bv, 5126, len(times), "VEC3")
            s_idx = len(samplers)
            samplers.append({"input": time_acc, "interpolation": "LINEAR", "output": t_acc})
            channels.append({"sampler": s_idx, "target": {"node": n_idx, "path": "translation"}})

        animations.append({
            "name": tr.name,
            "channels": channels,
            "samplers": samplers,
        })

    # Unmute tracks for saved state
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = False

    while len(bin_buf) % 4 != 0:
        bin_buf.append(0)

    gltf = {
        "asset": {"version": "2.0", "generator": "Blender-TableTennis-PureGLB"},
        "scene": 0,
        "scenes": [{"nodes": root_nodes}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": materials,
        "animations": animations,
        "buffers": [{"byteLength": len(bin_buf)}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
    with open(glb_path, "wb") as fp:
        fp.write(struct.pack("<III", 0x46546C67, 2, total_len))
        fp.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
        fp.write(json_bytes)
        fp.write(struct.pack("<II", len(bin_buf), 0x004E4942))
        fp.write(bin_buf)


def export_kit(kit, glb_path, save_blend=False):
    clear_scene()
    arm_obj = build_armature()
    build_character_meshes(arm_obj, kit)
    build_animations(arm_obj)

    if save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

    export_pure_glb(arm_obj, glb_path)
    print(f"Exported: {glb_path}")


if __name__ == "__main__":
    p1_kit = {
        "jersey": (0.09, 0.22, 0.56, 1.0),
        "accent": (0.98, 0.78, 0.08, 1.0),
        "shorts": (0.07, 0.08, 0.11, 1.0),
        "skin": (0.85, 0.65, 0.52, 1.0),
        "hair": (0.10, 0.08, 0.07, 1.0),
        "shoe": (0.90, 0.90, 0.92, 1.0),
        "rubber_front": (0.82, 0.12, 0.10, 1.0),
        "rubber_back": (0.08, 0.08, 0.09, 1.0),
    }

    p2_kit = {
        "jersey": (0.64, 0.10, 0.10, 1.0),
        "accent": (0.95, 0.95, 0.92, 1.0),
        "shorts": (0.10, 0.10, 0.12, 1.0),
        "skin": (0.76, 0.54, 0.40, 1.0),
        "hair": (0.16, 0.13, 0.11, 1.0),
        "shoe": (0.96, 0.72, 0.10, 1.0),
        "rubber_front": (0.08, 0.08, 0.09, 1.0),
        "rubber_back": (0.82, 0.12, 0.10, 1.0),
    }

    export_kit(p1_kit, os.path.join(OUT_DIR_MODELS, "player_p1.glb"), save_blend=True)
    export_kit(p2_kit, os.path.join(OUT_DIR_MODELS, "player_p2.glb"), save_blend=False)
    print("ALL BLENDER EXPORTS COMPLETE!")
