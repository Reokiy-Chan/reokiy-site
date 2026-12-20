# Mocap cleanup panel for Blender 4.x (the .bvh files come from tools/unity/MocapBake.cs).
# Use: Scripting workspace > Open this file > Run Script. A "Mocap" tab appears in the 3D view sidebar (N).
# Every button works on the active armature's current action and has Ctrl+Z.
import bpy, json, math, os, glob
from bpy.props import FloatProperty, IntProperty, EnumProperty, StringProperty, BoolProperty

ROOT = "Hips"
FEET = ("LeftFoot", "RightFoot")
SHINS = {"LeftFoot": "LeftLowerLeg", "RightFoot": "RightLowerLeg"}
FINGERS = ("Thumb", "Index", "Middle", "Ring", "Little")
DEFAULT_OUT = r"E:\linktree\public\anim\ready"
DEFAULT_IN = r"D:\reo1\Airi Crimson\MocapBVH"


# ---------- helpers ----------
def get_action(ob):
    return ob.animation_data.action if ob and ob.animation_data else None


def fcurves(action):
    """Works with the old (<=4.3) and the layered/slotted (4.4+) action API."""
    if hasattr(action, "fcurves"):
        return list(action.fcurves)
    out = []
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                out.extend(bag.fcurves)
    return out


def bone_of(fc):
    p = fc.data_path
    return p.split('"')[1] if p.startswith("pose.bones[") else None


def is_motion(fc):
    return fc.data_path.endswith(("rotation_euler", "rotation_quaternion", "location"))


def values(fc):
    return [k.co[1] for k in fc.keyframe_points]


def set_values(fc, vals):
    for k, v in zip(fc.keyframe_points, vals):
        k.co[1] = v
    fc.update()


def smoothstep(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def unwrap(vals):
    out = [vals[0]]
    for v in vals[1:]:
        p = out[-1]
        while v - p > math.pi:
            v -= 2 * math.pi
        while v - p < -math.pi:
            v += 2 * math.pi
        out.append(v)
    return out


def frame_range(act):
    r = act.frame_range
    return int(round(r[0])), int(round(r[1]))


class Base(bpy.types.Operator):
    bl_options = {"REGISTER", "UNDO"}

    @classmethod
    def poll(cls, ctx):
        ob = ctx.object
        return ob is not None and ob.type == "ARMATURE" and get_action(ob) is not None


# ---------- core steps (used by the buttons and by the batch) ----------
def do_trim(ob, sc):
    a, b = sc.frame_start, sc.frame_end
    shift = a - 1
    for fc in fcurves(get_action(ob)):
        pts = fc.keyframe_points
        for k in reversed(list(pts)):
            if k.co[0] < a - 0.001 or k.co[0] > b + 0.001:
                pts.remove(k)
        for k in pts:
            k.co[0] -= shift
            k.handle_left[0] -= shift
            k.handle_right[0] -= shift
        fc.update()
    sc.frame_start, sc.frame_end = 1, b - shift
    sc.frame_current = 1


def do_inplace(ob, mode):
    for fc in fcurves(get_action(ob)):
        if bone_of(fc) != ROOT or not fc.data_path.endswith("location") or fc.array_index == 1:
            continue
        v = values(fc)
        if not v:
            continue
        if mode == "LOCK":
            v = [v[0]] * len(v)
        else:  # remove the straight line from first to last, keep the wobble
            n = len(v) - 1 or 1
            v = [x - (v[-1] - v[0]) * i / n for i, x in enumerate(v)]
        set_values(fc, v)


def do_loop(ob, N0):
    for fc in fcurves(get_action(ob)):
        if not is_motion(fc):
            continue
        v = values(fc)
        n = len(v)
        N = min(N0, n // 2)
        if N < 2:
            continue
        for i in range(N):
            w = smoothstep((i + 1) / N)
            v[n - N + i] = v[n - N + i] * (1 - w) + v[0] * w
        set_values(fc, v)


def do_smooth(ob, r):
    w = [r + 1 - abs(i) for i in range(-r, r + 1)]
    for fc in fcurves(get_action(ob)):
        if not is_motion(fc):
            continue
        v = values(fc)
        n = len(v)
        out = []
        for i in range(n):
            s = t = 0.0
            for j, wj in zip(range(i - r, i + r + 1), w):
                jj = min(n - 1, max(0, j))
                s += v[jj] * wj
                t += wj
            out.append(s / t)
        set_values(fc, out)


def finger_curves(action):
    return [fc for fc in fcurves(action)
            if bone_of(fc) and any(f in bone_of(fc) for f in FINGERS) and is_motion(fc)]


def finger_key(fc):
    return "%s|%d" % (fc.data_path, fc.array_index)


def do_fingers(ob, amt):
    act = get_action(ob)
    if "mocap_orig_fingers" not in act:
        act["mocap_orig_fingers"] = json.dumps({finger_key(fc): values(fc) for fc in finger_curves(act)})
    orig = json.loads(act["mocap_orig_fingers"])
    for fc in finger_curves(act):
        o = orig.get(finger_key(fc))
        if o and len(o) == len(fc.keyframe_points):
            set_values(fc, [x * amt for x in o])


# ---------- feet ----------
def feet_world(ob, sc, f0, f1):
    """World positions (Blender Z up) of both ankles for every frame."""
    out = {n: [] for n in FEET}
    cur = sc.frame_current
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        for n in FEET:
            out[n].append(ob.matrix_world @ ob.pose.bones[n].head)
    sc.frame_set(cur)
    return out


def do_ground(ob, sc):
    """Move the hips up/down so the lowest ankle of the clip sits at the rest-pose ankle height."""
    f0, f1 = frame_range(get_action(ob))
    rest_h = min((ob.matrix_world @ ob.pose.bones[n].bone.head_local).z for n in FEET)
    low = lambda: min(min(p.z for p in v) for v in feet_world(ob, sc, f0, f1).values())
    delta = rest_h - low()
    if abs(delta) < 1e-4:
        return 0.0
    hips = [fc for fc in fcurves(get_action(ob)) if bone_of(fc) == ROOT and fc.data_path.endswith("location") and fc.array_index == 1]
    if not hips:
        return 0.0
    def shift(d):
        for fc in hips:
            set_values(fc, [x + d for x in values(fc)])
    before = abs(delta)
    shift(delta)
    if abs(rest_h - low()) > before:  # wrong direction (hips axis flipped): undo and go the other way
        shift(-2 * delta)
    return delta


def contacts(zs, xy, floor, h_tol, v_tol, min_len=4, max_gap=2):
    n = len(zs)
    c = [zs[i] - floor < h_tol and (i == 0 or (xy[i] - xy[i - 1]).length < v_tol) for i in range(n)]
    # fill short gaps, drop short runs
    i = 0
    while i < n:
        if not c[i]:
            j = i
            while j < n and not c[j]:
                j += 1
            if 0 < i and j < n and j - i <= max_gap:
                for k in range(i, j):
                    c[k] = True
            i = j
        else:
            i += 1
    segs, i = [], 0
    while i < n:
        if c[i]:
            j = i
            while j < n and c[j]:
                j += 1
            if j - i >= min_len:
                segs.append((i, j - 1))
            i = j
        else:
            i += 1
    return segs


def do_plant(ctx, ob, sc, h_tol, ramp):
    """Plant feet: while a foot is in contact, an IK target holds its horizontal position; then bake back to keys."""
    act = get_action(ob)
    f0, f1 = frame_range(act)
    pos = feet_world(ob, sc, f0, f1)
    floor = min(min(p.z for p in v) for v in pos.values())
    targets = {}
    planted_total = 0
    for foot in FEET:
        shin = SHINS[foot]
        if shin not in ob.pose.bones:
            continue
        P = pos[foot]
        zs = [p.z for p in P]
        xy = [p.xy.copy() for p in P]
        segs = contacts(zs, xy, floor, h_tol, 0.012)
        planted_total += len(segs)
        w = [0.0] * len(P)
        hold = [None] * len(P)
        for a, b in segs:
            mean = sum((xy[i] for i in range(a, b + 1)), xy[a] * 0) / (b - a + 1)
            for i in range(a, b + 1):
                w[i] = smoothstep(min((i - a + 1) / ramp, (b - i + 1) / ramp))
                hold[i] = mean
        emp = bpy.data.objects.new("mocap_ik_" + foot, None)
        sc.collection.objects.link(emp)
        for i, p in enumerate(P):
            t = p.copy()
            if hold[i] is not None:
                t.x = p.x * (1 - w[i]) + hold[i].x * w[i]
                t.y = p.y * (1 - w[i]) + hold[i].y * w[i]
            emp.location = t
            emp.keyframe_insert("location", frame=f0 + i)
        targets[foot] = emp
        c = ob.pose.bones[shin].constraints.new("IK")
        c.target = emp
        c.chain_count = 2
        c.use_tail = True
        c.use_stretch = False
    if planted_total == 0:
        for e in targets.values():
            bpy.data.objects.remove(e)
        for foot in FEET:
            pb = ob.pose.bones.get(SHINS[foot])
            for c in list(pb.constraints) if pb else []:
                if c.type == "IK":
                    pb.constraints.remove(c)
        return 0
    # bake the IK result into normal keys
    for o in ctx.view_layer.objects:
        o.select_set(False)
    ob.select_set(True)
    ctx.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.nla.bake(frame_start=f0, frame_end=f1, step=1, only_selected=False, visual_keying=True,
                     clear_constraints=True, use_current_action=True, bake_types={"POSE"})
    bpy.ops.object.mode_set(mode="OBJECT")
    for e in targets.values():
        bpy.data.objects.remove(e)
    for fc in fcurves(get_action(ob)):
        if fc.data_path.endswith("rotation_euler") and len(fc.keyframe_points) > 1:
            set_values(fc, unwrap(values(fc)))
    return planted_total


# ---------- export for the web (world-space deltas, independent of Blender's bone axes) ----------
def write_json(ob, sc, path):
    f0, f1 = frame_range(get_action(ob)) if get_action(ob) else (sc.frame_start, sc.frame_end)
    pbs = list(ob.pose.bones)
    rest = {pb.name: pb.bone.matrix_local.to_quaternion().inverted() for pb in pbs}
    q = {pb.name: [] for pb in pbs}
    hips = []
    cur = sc.frame_current
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        for pb in pbs:
            d = pb.matrix.to_quaternion() @ rest[pb.name]
            # Blender (Z up) -> site (Y up). Matches the import axes used here (forward Z, up Y): (x, y, z) -> (-x, z, y).
            # Always import with the panel's "Import BVH" button, otherwise this mapping is off by a turn.
            q[pb.name] += [round(-d.x, 5), round(d.z, 5), round(d.y, 5), round(d.w, 5)]
        if ROOT in ob.pose.bones:
            p = ob.pose.bones[ROOT].matrix.translation
            hips += [round(-p.x, 5), round(p.z, 5), round(p.y, 5)]
    sc.frame_set(cur)
    fps = sc.render.fps / sc.render.fps_base
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as fh:
        json.dump({"version": 1, "fps": fps, "frames": f1 - f0 + 1, "hips": hips, "q": q}, fh, separators=(",", ":"))
    return f1 - f0 + 1


# ---------- operators ----------
class MOCAP_OT_import(bpy.types.Operator):
    bl_idname = "mocap.import_bvh"
    bl_label = "Import BVH"
    filepath: StringProperty(subtype="FILE_PATH")
    filter_glob: StringProperty(default="*.bvh", options={"HIDDEN"})

    def invoke(self, ctx, ev):
        self.filepath = ctx.scene.mocap_in_dir
        ctx.window_manager.fileselect_add(self)
        return {"RUNNING_MODAL"}

    def execute(self, ctx):
        bpy.ops.import_anim.bvh(filepath=self.filepath, axis_forward="Z", axis_up="Y",
                                rotate_mode="NATIVE", global_scale=1.0, update_scene_fps=True,
                                update_scene_duration=True)
        return {"FINISHED"}


class MOCAP_OT_trim(Base):
    bl_idname = "mocap.trim"
    bl_label = "Trim to timeline range"
    bl_description = "Keep only the keys between the scene Start and End frames and move them to start at frame 1"

    def execute(self, ctx):
        do_trim(ctx.object, ctx.scene)
        return {"FINISHED"}


class MOCAP_OT_inplace(Base):
    bl_idname = "mocap.inplace"
    bl_label = "Hips in place"
    bl_description = "Fix hip drift on the horizontal axes (X and Z of the hips bone). Height (Y) is kept"

    def execute(self, ctx):
        do_inplace(ctx.object, ctx.scene.mocap_drift)
        return {"FINISHED"}


class MOCAP_OT_loop(Base):
    bl_idname = "mocap.loop"
    bl_label = "Close loop"
    bl_description = "Blend the last frames into the first one so the clip can repeat without a jump"

    def execute(self, ctx):
        do_loop(ctx.object, ctx.scene.mocap_loop_frames)
        return {"FINISHED"}


class MOCAP_OT_smooth(Base):
    bl_idname = "mocap.smooth"
    bl_label = "Smooth"
    bl_description = "Low-pass filter every motion curve. Higher radius = smoother, but also softer, motion"

    def execute(self, ctx):
        do_smooth(ctx.object, ctx.scene.mocap_smooth)
        return {"FINISHED"}


class MOCAP_OT_fingers(Base):
    bl_idname = "mocap.fingers"
    bl_label = "Apply finger amount"
    bl_description = "0 = fingers in the neutral rest pose, 1 = fingers exactly as captured. Can be re-run any time"

    def execute(self, ctx):
        do_fingers(ctx.object, ctx.scene.mocap_fingers)
        return {"FINISHED"}


class MOCAP_OT_fingers_reset(Base):
    bl_idname = "mocap.fingers_reset"
    bl_label = "Restore captured fingers"

    def execute(self, ctx):
        ctx.scene.mocap_fingers = 1.0
        do_fingers(ctx.object, 1.0)
        return {"FINISHED"}


class MOCAP_OT_ground(Base):
    bl_idname = "mocap.ground"
    bl_label = "Ground feet"
    bl_description = "Move the hips up/down so the lowest ankle touches the floor (fixes floating or sunken feet)"

    def execute(self, ctx):
        d = do_ground(ctx.object, ctx.scene)
        self.report({"INFO"}, "Hips moved %.3f m" % d)
        return {"FINISHED"}


class MOCAP_OT_plant(Base):
    bl_idname = "mocap.plant"
    bl_label = "Plant feet (stop sliding)"
    bl_description = "Finds when each foot is on the floor and holds its position there with IK, then bakes the result"

    def execute(self, ctx):
        n = do_plant(ctx, ctx.object, ctx.scene, ctx.scene.mocap_foot_tol, ctx.scene.mocap_foot_ramp)
        self.report({"INFO"}, "%d planted foot segments" % n if n else "No foot contacts found (raise 'Floor tolerance')")
        return {"FINISHED"}


class MOCAP_OT_export_json(Base):
    bl_idname = "mocap.export_json"
    bl_label = "Export for web (.json)"
    bl_description = "Writes <output folder>/<name>.json: per-bone world rotation relative to the rest pose, in the site's axes (Y up)"

    def execute(self, ctx):
        sc = ctx.scene
        name = (sc.mocap_name or get_action(ctx.object).name).replace(".bvh", "")
        path = os.path.join(bpy.path.abspath(sc.mocap_out_dir), name + ".json")
        n = write_json(ctx.object, sc, path)
        self.report({"INFO"}, "Wrote %s (%d frames)" % (path, n))
        return {"FINISHED"}


class MOCAP_OT_export(Base):
    bl_idname = "mocap.export"
    bl_label = "Export clip (glTF / BVH)"
    filepath: StringProperty(subtype="FILE_PATH")
    kind: EnumProperty(items=[("GLB", "glTF (.glb)", ""), ("BVH", "BVH (.bvh)", "")], default="BVH")

    def invoke(self, ctx, ev):
        name = get_action(ctx.object).name.replace(".", "_")
        self.filepath = bpy.path.abspath("//") + name + (".glb" if self.kind == "GLB" else ".bvh")
        ctx.window_manager.fileselect_add(self)
        return {"RUNNING_MODAL"}

    def execute(self, ctx):
        if self.kind == "BVH":
            bpy.ops.export_anim.bvh(filepath=self.filepath, frame_start=ctx.scene.frame_start,
                                    frame_end=ctx.scene.frame_end, rotate_mode="NATIVE", root_transform_only=False)
        else:
            bpy.ops.export_scene.gltf(filepath=self.filepath, export_format="GLB", use_selection=True,
                                      export_animations=True, export_skins=False,
                                      export_apply=False, export_force_sampling=True)
        return {"FINISHED"}


class MOCAP_OT_batch(bpy.types.Operator):
    bl_idname = "mocap.batch"
    bl_label = "Process whole folder"
    bl_description = "Imports every .bvh in the input folder, applies the ticked steps and writes a .json per file to the output folder. Files named *_loop also get 'Close loop'"
    bl_options = {"REGISTER"}

    def execute(self, ctx):
        sc = ctx.scene
        files = sorted(glob.glob(os.path.join(bpy.path.abspath(sc.mocap_in_dir), "*.bvh")))
        if not files:
            self.report({"ERROR"}, "No .bvh files in the input folder")
            return {"CANCELLED"}
        done, notes = 0, []
        for fp in files:
            name = os.path.splitext(os.path.basename(fp))[0]
            before = set(bpy.data.objects)
            try:
                bpy.ops.import_anim.bvh(filepath=fp, axis_forward="Z", axis_up="Y", rotate_mode="NATIVE",
                                        global_scale=1.0, update_scene_fps=True, update_scene_duration=True)
                new = [o for o in bpy.data.objects if o not in before and o.type == "ARMATURE"]
                if not new:
                    raise RuntimeError("import produced no armature")
                ob = new[0]
                for o in ctx.view_layer.objects:
                    o.select_set(False)
                ob.select_set(True)
                ctx.view_layer.objects.active = ob
                act = get_action(ob)
                sc.frame_start, sc.frame_end = frame_range(act)
                if sc.mocap_b_inplace:
                    do_inplace(ob, sc.mocap_drift)
                if sc.mocap_b_smooth:
                    do_smooth(ob, sc.mocap_smooth)
                if sc.mocap_b_ground:
                    do_ground(ob, sc)
                if sc.mocap_b_plant:
                    do_plant(ctx, ob, sc, sc.mocap_foot_tol, sc.mocap_foot_ramp)
                if sc.mocap_b_fingers:
                    do_fingers(ob, sc.mocap_fingers)
                if name.lower().endswith("_loop"):
                    do_loop(ob, sc.mocap_loop_frames)
                out = os.path.join(bpy.path.abspath(sc.mocap_out_dir), name.replace("_loop", "") + ".json")
                write_json(ob, sc, out)
                done += 1
            except Exception as e:  # keep going with the next file
                notes.append("%s: %s" % (name, e))
            finally:
                for o in [o for o in bpy.data.objects if o not in before]:
                    data, a = o.data, get_action(o)
                    bpy.data.objects.remove(o)
                    if a and a.users == 0:
                        bpy.data.actions.remove(a)
                    if data and data.users == 0:
                        bpy.data.armatures.remove(data)
        self.report({"WARNING" if notes else "INFO"}, "%d/%d files done%s" % (done, len(files), (" · " + " | ".join(notes)) if notes else ""))
        return {"FINISHED"}


# ---------- panel ----------
class MOCAP_PT_panel(bpy.types.Panel):
    bl_label = "Mocap"
    bl_idname = "MOCAP_PT_panel"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Mocap"

    def draw(self, ctx):
        l, sc = self.layout, ctx.scene
        b = l.box()
        b.label(text="Folders")
        b.prop(sc, "mocap_in_dir", text="BVH in")
        b.prop(sc, "mocap_out_dir", text="JSON out")
        l.operator("mocap.import_bvh", icon="IMPORT")
        b = l.box()
        b.label(text="1 · Trim (set Start/End in the Timeline first)")
        b.operator("mocap.trim", icon="CON_ACTION")
        b = l.box()
        b.label(text="2 · Hips")
        b.prop(sc, "mocap_drift", text="")
        b.operator("mocap.inplace", icon="ORIENTATION_GLOBAL")
        b = l.box()
        b.label(text="3 · Feet")
        b.operator("mocap.ground", icon="TRIA_DOWN_BAR")
        b.prop(sc, "mocap_foot_tol")
        b.prop(sc, "mocap_foot_ramp")
        b.operator("mocap.plant", icon="SNAP_FACE")
        b = l.box()
        b.label(text="4 · Smooth")
        b.prop(sc, "mocap_smooth")
        b.operator("mocap.smooth", icon="SMOOTHCURVE")
        b = l.box()
        b.label(text="5 · Fingers")
        b.prop(sc, "mocap_fingers", slider=True)
        row = b.row()
        row.operator("mocap.fingers", icon="HAND")
        row.operator("mocap.fingers_reset", text="Restore")
        b = l.box()
        b.label(text="6 · Loop (🔁 clips only)")
        b.prop(sc, "mocap_loop_frames")
        b.operator("mocap.loop", icon="FILE_REFRESH")
        b = l.box()
        b.label(text="7 · Export")
        b.prop(sc, "mocap_name", text="Name")
        b.operator("mocap.export_json", icon="EXPORT")
        r = b.row()
        r.operator("mocap.export", text="glTF").kind = "GLB"
        r.operator("mocap.export", text="BVH").kind = "BVH"
        b = l.box()
        b.label(text="Batch: every .bvh in 'BVH in'")
        col = b.column(align=True)
        col.prop(sc, "mocap_b_inplace")
        col.prop(sc, "mocap_b_ground")
        col.prop(sc, "mocap_b_plant")
        col.prop(sc, "mocap_b_smooth")
        col.prop(sc, "mocap_b_fingers")
        b.label(text="(*_loop files also close the loop)")
        b.operator("mocap.batch", icon="FILE_FOLDER")


CLASSES = (MOCAP_OT_import, MOCAP_OT_trim, MOCAP_OT_inplace, MOCAP_OT_loop, MOCAP_OT_smooth,
           MOCAP_OT_fingers, MOCAP_OT_fingers_reset, MOCAP_OT_ground, MOCAP_OT_plant,
           MOCAP_OT_export, MOCAP_OT_export_json, MOCAP_OT_batch, MOCAP_PT_panel)


def register():
    S = bpy.types.Scene
    S.mocap_in_dir = StringProperty(name="BVH folder", subtype="DIR_PATH", default=DEFAULT_IN)
    S.mocap_out_dir = StringProperty(name="Output folder", subtype="DIR_PATH", default=DEFAULT_OUT)
    S.mocap_name = StringProperty(name="Name", default="")
    S.mocap_drift = EnumProperty(items=[("LOCK", "Lock X/Z to first frame", ""),
                                        ("DETREND", "Remove drift, keep sway", "")], default="LOCK")
    S.mocap_smooth = IntProperty(name="Radius (frames)", default=2, min=1, max=12)
    S.mocap_fingers = FloatProperty(name="Finger amount", default=1.0, min=0.0, max=1.5)
    S.mocap_loop_frames = IntProperty(name="Blend frames", default=10, min=2, max=60)
    S.mocap_foot_tol = FloatProperty(name="Floor tolerance (m)", default=0.04, min=0.005, max=0.2)
    S.mocap_foot_ramp = IntProperty(name="Ease in/out (frames)", default=3, min=1, max=12)
    S.mocap_b_inplace = BoolProperty(name="Hips in place", default=True)
    S.mocap_b_ground = BoolProperty(name="Ground feet", default=True)
    S.mocap_b_plant = BoolProperty(name="Plant feet", default=False)
    S.mocap_b_smooth = BoolProperty(name="Smooth", default=False)
    S.mocap_b_fingers = BoolProperty(name="Finger amount", default=False)
    for c in CLASSES:
        bpy.utils.register_class(c)


def unregister():
    for c in reversed(CLASSES):
        try:
            bpy.utils.unregister_class(c)
        except RuntimeError:
            pass


try:
    unregister()
except Exception:
    pass
register()
