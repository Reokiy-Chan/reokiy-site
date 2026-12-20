// Copia este archivo a Assets/Editor/MocapBake.cs del proyecto de Unity.
//
// AUTOMATICO: con Unity abierto y la escena con Avatar_MocapPreview, cada toma cruda (.json de Json2Anim) que aparezca en
//   E:\linktree\public\anim\**  (menos las carpetas ready/ y baked/) se convierte sola en  public\anim\baked\<nombre>.json
//   (rotaciones por hueso, con dedos, listas para el visor /lab/anim). Menu: TaaDev > Mocap > Auto-bake watcher (on/off).
// MANUAL: TaaDev > Mocap > Bake clips to BVH  (para los .anim seleccionados; escribe .bvh y .json).
#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using Newtonsoft.Json;
using UnityEditor;
using UnityEngine;

[InitializeOnLoad]
public static class MocapAuto
{
    const string Key = "MocapAuto.enabled";
    static double next;
    static bool warnedAvatar;
    static readonly HashSet<string> failed = new HashSet<string>();

    static MocapAuto() { EditorApplication.update += Tick; }

    static bool On { get { return EditorPrefs.GetBool(Key, true); } }

    [MenuItem("TaaDev/Mocap/Auto-bake watcher (toggle)")]
    static void Toggle()
    {
        EditorPrefs.SetBool(Key, !On);
        Debug.Log("[MocapAuto] " + (On ? "ENCENDIDO" : "apagado"));
    }

    static void Tick()
    {
        if (!On || EditorApplication.isPlayingOrWillChangePlaymode || EditorApplication.isCompiling || EditorApplication.isUpdating) return;
        if (EditorApplication.timeSinceStartup < next) return;
        next = EditorApplication.timeSinceStartup + 3;
        string root = MocapBake.WebRoot;
        if (!Directory.Exists(root)) return;
        string baked = Path.Combine(root, "baked");
        foreach (string f in Directory.EnumerateFiles(root, "*.json", SearchOption.AllDirectories))
        {
            string low = f.Replace('/', '\\').ToLowerInvariant();
            if (low.Contains("\\ready\\") || low.Contains("\\baked\\")) continue;
            string outPath = Path.Combine(baked, MocapBake.SafeName(Path.GetFileNameWithoutExtension(f)) + ".json");
            DateTime stamp = File.GetLastWriteTimeUtc(f);
            if (File.Exists(outPath) && File.GetLastWriteTimeUtc(outPath) >= stamp) continue;
            string key = f + "|" + stamp.Ticks;
            if (failed.Contains(key)) continue;
            GameObject avatar = MocapBake.FindAvatar();
            if (avatar == null)
            {
                if (!warnedAvatar) { Debug.LogWarning("[MocapAuto] Hay tomas nuevas pero no encuentro Avatar_MocapPreview (humanoide) en la escena."); warnedAvatar = true; }
                return;
            }
            warnedAvatar = false;
            try
            {
                if (MocapBake.BakeRawJson(avatar, f, outPath)) Debug.Log("[MocapAuto] " + Path.GetFileName(f) + " -> baked/" + Path.GetFileName(outPath));
                else failed.Add(key); // no es un json de Json2Anim
            }
            catch (Exception e) { failed.Add(key); Debug.LogError("[MocapAuto] " + f + ": " + e); }
            return; // una toma por pasada
        }
    }
}

public static class MocapBake
{
    public const float Fps = 30f;
    public const string DefaultWebRoot = @"E:\linktree\public\anim";
    static readonly CultureInfo Inv = CultureInfo.InvariantCulture;

    public static string WebRoot { get { return EditorPrefs.GetString("MocapAuto.root", DefaultWebRoot); } }

    public static string SafeName(string s)
    {
        var sb = new StringBuilder();
        foreach (char c in s) sb.Append(char.IsLetterOrDigit(c) || c == '_' || c == '-' || c == '+' || c == '.' ? c : '_');
        return sb.ToString();
    }

    class Joint
    {
        public string name;
        public Transform t;
        public Joint parent;
        public List<Joint> kids = new List<Joint>();
        public Quaternion restW;   // rotacion mundial en reposo (ya espejada a mano derecha)
        public Vector3 restP;      // posicion mundial en reposo (espejada)
        public Quaternion delta;   // rotacion mundial respecto al reposo, frame actual
        public Vector3 prev;       // euler anterior, para evitar saltos de 360
    }

    // Unity es mano izquierda, BVH/three.js mano derecha: espejamos el eje X.
    static Vector3 MirrorP(Vector3 v) { return new Vector3(-v.x, v.y, v.z); }
    static Quaternion MirrorQ(Quaternion q) { return new Quaternion(q.x, -q.y, -q.z, q.w); }

    // Orden de canales BVH: Zrotation Xrotation Yrotation  (M = Rz * Rx * Ry)
    static Vector3 EulerZXY(Quaternion q)
    {
        Matrix4x4 m = Matrix4x4.Rotate(q);
        float sx = Mathf.Clamp(m.m21, -1f, 1f);
        float x = Mathf.Asin(sx), z, y;
        if (Mathf.Abs(sx) < 0.99999f) { z = Mathf.Atan2(-m.m01, m.m11); y = Mathf.Atan2(-m.m20, m.m22); }
        else { z = Mathf.Atan2(m.m10, m.m00); y = 0f; }
        return new Vector3(z, x, y) * Mathf.Rad2Deg; // (Z, X, Y)
    }

    public static GameObject FindAvatar()
    {
        GameObject src = GameObject.Find("Avatar_MocapPreview");
        if (src == null)
        {
            Animator any = UnityEngine.Object.FindObjectOfType<Animator>();
            if (any != null) src = any.gameObject;
        }
        Animator sa = src != null ? src.GetComponent<Animator>() : null;
        return sa != null && sa.isHuman ? src : null;
    }

    // ---------------------------------------------------------------- menu manual
    [MenuItem("TaaDev/Mocap/Bake clips to BVH")]
    static void Run()
    {
        GameObject src = FindAvatar();
        if (src == null)
        {
            EditorUtility.DisplayDialog("Mocap", "No encuentro un avatar humanoide en la escena. Crea/activa Avatar_MocapPreview (copia de tu avatar).", "OK");
            return;
        }
        var clips = new List<AnimationClip>(Selection.GetFiltered<AnimationClip>(SelectionMode.Assets));
        if (clips.Count == 0)
            foreach (string g in AssetDatabase.FindAssets("t:AnimationClip", new[] { "Assets/Mocap" }))
            {
                var c = AssetDatabase.LoadAssetAtPath<AnimationClip>(AssetDatabase.GUIDToAssetPath(g));
                if (c != null) clips.Add(c);
            }
        if (clips.Count == 0)
        {
            EditorUtility.DisplayDialog("Mocap", "Selecciona uno o varios .anim en el Project (o ponlos en Assets/Mocap).", "OK");
            return;
        }
        string outDir = Path.Combine(Directory.GetParent(Application.dataPath).FullName, "MocapBVH");
        Directory.CreateDirectory(outDir);
        string bakedDir = Path.Combine(WebRoot, "baked");
        int ok = 0;
        foreach (AnimationClip clip in clips)
        {
            if (!clip.isHumanMotion) { Debug.LogWarning("[MocapBake] " + clip.name + " no es humanoide, se salta."); continue; }
            try
            {
                Bake(src, clip, Path.Combine(outDir, clip.name + ".bvh"), Directory.Exists(WebRoot) ? Path.Combine(bakedDir, SafeName(clip.name) + ".json") : null);
                ok++;
            }
            catch (Exception e) { Debug.LogError("[MocapBake] " + clip.name + ": " + e); }
        }
        EditorUtility.DisplayDialog("Mocap", ok + " clip(s) escritos en\n" + outDir, "OK");
    }

    // ---------------------------------------------------------------- toma cruda de Json2Anim
    class RawCurve { public List<Keyframe> keyframes = new List<Keyframe>(); }
    class RawTake
    {
        public List<RawCurve> curves;
        public List<Keyframe> rootPosX, rootPosY, rootPosZ, rootRotW, rootRotX, rootRotY, rootRotZ;
    }

    static string HandFix(string from)
    {   // mismo renombrado que JsonAnimImporter.handMuscleFix
        foreach (string f in new[] { "Thumb", "Index", "Middle", "Ring", "Little" })
        {
            from = from.Replace("Left " + f, "LeftHand." + f).Replace("Right " + f, "RightHand." + f);
            from = from.Replace(f + " ", f + ".");
        }
        return from;
    }

    static List<Keyframe> Const(List<Keyframe> k)
    {
        var r = new List<Keyframe>();
        foreach (Keyframe x in k) r.Add(new Keyframe(x.time, x.value, float.PositiveInfinity, float.PositiveInfinity));
        return r;
    }

    /// <returns>false si el archivo no es una toma de Json2Anim.</returns>
    public static bool BakeRawJson(GameObject avatar, string path, string jsonOut)
    {
        string text = File.ReadAllText(path);
        if (text.IndexOf("\"curves\"", 0, Math.Min(text.Length, 4096), StringComparison.Ordinal) < 0) return false;
        RawTake d = JsonConvert.DeserializeObject<RawTake>(text);
        if (d == null || d.curves == null || d.curves.Count < HumanTrait.MuscleCount) return false;
        var clip = new AnimationClip();
        string[] mn = HumanTrait.MuscleName;
        for (int i = 0; i < mn.Length; i++)
            clip.SetCurve("", typeof(Animator), HandFix(mn[i]), new AnimationCurve(d.curves[i].keyframes.ToArray()));
        clip.SetCurve("", typeof(Animator), "RootT.x", new AnimationCurve(d.rootPosX.ToArray()));
        clip.SetCurve("", typeof(Animator), "RootT.y", new AnimationCurve(d.rootPosY.ToArray()));
        clip.SetCurve("", typeof(Animator), "RootT.z", new AnimationCurve(d.rootPosZ.ToArray()));
        clip.SetCurve("", typeof(Animator), "RootQ.w", new AnimationCurve(Const(d.rootRotW).ToArray()));
        clip.SetCurve("", typeof(Animator), "RootQ.x", new AnimationCurve(Const(d.rootRotX).ToArray()));
        clip.SetCurve("", typeof(Animator), "RootQ.y", new AnimationCurve(Const(d.rootRotY).ToArray()));
        clip.SetCurve("", typeof(Animator), "RootQ.z", new AnimationCurve(Const(d.rootRotZ).ToArray()));
        Bake(avatar, clip, null, jsonOut);
        UnityEngine.Object.DestroyImmediate(clip);
        return true;
    }

    // ---------------------------------------------------------------- nucleo
    public static void Bake(GameObject src, AnimationClip clip, string bvhPath, string jsonPath)
    {
        GameObject go = UnityEngine.Object.Instantiate(src);
        go.hideFlags = HideFlags.HideAndDontSave;
        go.transform.SetPositionAndRotation(Vector3.zero, Quaternion.identity);
        go.transform.localScale = Vector3.one;
        Animator an = go.GetComponent<Animator>();
        an.applyRootMotion = true;
        HumanPoseHandler handler = null;
        HumanPose hp = new HumanPose();
        try
        {
            // ---- huesos humanoides y su jerarquia
            var map = new Dictionary<Transform, Joint>();
            var list = new List<Joint>();
            for (int i = 0; i < (int)HumanBodyBones.LastBone; i++)
            {
                Transform t = an.GetBoneTransform((HumanBodyBones)i);
                if (t == null || map.ContainsKey(t)) continue;
                var j = new Joint { name = ((HumanBodyBones)i).ToString(), t = t };
                map[t] = j; list.Add(j);
            }
            foreach (Joint j in list)
                for (Transform p = j.t.parent; p != null; p = p.parent)
                    if (map.TryGetValue(p, out Joint pj)) { j.parent = pj; pj.kids.Add(j); break; }
            Joint root = map[an.GetBoneTransform(HumanBodyBones.Hips)];

            // ---- pose de reposo: la pose del avatar tal como esta en la escena (su T-pose real, la misma del modelo
            // de la web). NO la de "musculos a 0", que tiene los brazos mas bajos y descuadra el retarget.
            foreach (Joint j in list) { j.restW = MirrorQ(j.t.rotation); j.restP = MirrorP(j.t.position); }
            handler = new HumanPoseHandler(an.avatar, go.transform);
            handler.GetHumanPose(ref hp);
            go.transform.SetPositionAndRotation(Vector3.zero, Quaternion.identity);

            // ---- orden depth-first
            var order = new List<Joint>();
            var sb = new StringBuilder("HIERARCHY\n");
            WriteJoint(sb, root, 0, order);
            int frames = Mathf.FloorToInt(clip.length * Fps) + 1;
            sb.Append("MOTION\nFrames: ").Append(frames).Append("\nFrame Time: ").Append((1f / Fps).ToString("F6", Inv)).Append('\n');

            // No usamos Animator/PlayableGraph (en modo edicion no mueve los huesos): leemos las curvas
            // de musculos del clip y las metemos a mano con HumanPoseHandler.
            var curves = new Dictionary<string, AnimationCurve>();
            foreach (EditorCurveBinding b in AnimationUtility.GetCurveBindings(clip))
                curves[b.propertyName] = AnimationUtility.GetEditorCurve(clip, b);
            string[] mn = HumanTrait.MuscleName;
            var mc = new AnimationCurve[mn.Length];
            int found = 0;
            // Los dedos en el clip se llaman "Left Hand.Index 1 Stretched" y en HumanTrait "Left Index 1 Stretched":
            // comparamos sin "hand.", sin puntos ni espacios y en minusculas.
            var norm = new Dictionary<string, AnimationCurve>();
            foreach (var kv in curves) norm[Norm(kv.Key)] = kv.Value;
            var missing = new StringBuilder();
            for (int i = 0; i < mn.Length; i++)
            {
                if (norm.TryGetValue(Norm(mn[i]), out mc[i])) found++;
                else missing.Append(mn[i]).Append(" | ");
            }
            if (missing.Length > 0) Debug.LogWarning("[MocapBake] sin curva: " + missing);
            Debug.Log("[MocapBake] " + clip.name + ": " + found + "/" + mn.Length + " curvas de musculo");
            if (found == 0) throw new Exception("el clip no tiene curvas de musculo humanoide");

            var jq = new Dictionary<string, StringBuilder>();
            var jh = new StringBuilder();
            foreach (Joint j in order) jq[j.name] = new StringBuilder();

            for (int f = 0; f < frames; f++)
            {
                float time = Mathf.Min(f / Fps, clip.length);
                for (int i = 0; i < mn.Length; i++) hp.muscles[i] = mc[i] != null ? mc[i].Evaluate(time) : 0f;
                if (curves.ContainsKey("RootT.x"))
                    hp.bodyPosition = new Vector3(curves["RootT.x"].Evaluate(time), curves["RootT.y"].Evaluate(time), curves["RootT.z"].Evaluate(time));
                if (curves.ContainsKey("RootQ.w"))
                {
                    var q = new Quaternion(curves["RootQ.x"].Evaluate(time), curves["RootQ.y"].Evaluate(time), curves["RootQ.z"].Evaluate(time), curves["RootQ.w"].Evaluate(time));
                    float len = Mathf.Sqrt(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w);
                    hp.bodyRotation = len > 1e-6f ? new Quaternion(q.x / len, q.y / len, q.z / len, q.w / len) : Quaternion.identity;
                }
                handler.SetHumanPose(ref hp);
                Vector3 rp = MirrorP(root.t.position);
                sb.Append(rp.x.ToString("F5", Inv)).Append(' ').Append(rp.y.ToString("F5", Inv)).Append(' ').Append(rp.z.ToString("F5", Inv));
                jh.Append(f > 0 ? "," : "").Append(rp.x.ToString("F5", Inv)).Append(',').Append(rp.y.ToString("F5", Inv)).Append(',').Append(rp.z.ToString("F5", Inv));
                foreach (Joint j in order)
                {
                    j.delta = MirrorQ(j.t.rotation) * Quaternion.Inverse(j.restW);
                    Quaternion dq = j.delta;
                    if (dq.w < 0) dq = new Quaternion(-dq.x, -dq.y, -dq.z, -dq.w);
                    jq[j.name].Append(f > 0 ? "," : "").Append(dq.x.ToString("F5", Inv)).Append(',').Append(dq.y.ToString("F5", Inv)).Append(',').Append(dq.z.ToString("F5", Inv)).Append(',').Append(dq.w.ToString("F5", Inv));
                    Quaternion local = j.parent == null ? j.delta : Quaternion.Inverse(j.parent.delta) * j.delta;
                    Vector3 e = EulerZXY(local);
                    if (f > 0)
                    {
                        for (int k = 0; k < 3; k++)
                        {
                            while (e[k] - j.prev[k] > 180f) e[k] -= 360f;
                            while (e[k] - j.prev[k] < -180f) e[k] += 360f;
                        }
                    }
                    j.prev = e;
                    sb.Append(' ').Append(e.x.ToString("F4", Inv)).Append(' ').Append(e.y.ToString("F4", Inv)).Append(' ').Append(e.z.ToString("F4", Inv));
                }
                sb.Append('\n');
            }
            if (!string.IsNullOrEmpty(bvhPath))
            {
                Directory.CreateDirectory(Path.GetDirectoryName(bvhPath));
                File.WriteAllText(bvhPath, sb.ToString());
            }
            if (!string.IsNullOrEmpty(jsonPath))
            {
                Directory.CreateDirectory(Path.GetDirectoryName(jsonPath));
                var js = new StringBuilder();
                js.Append("{\"version\":1,\"fps\":").Append(((int)Fps).ToString(Inv)).Append(",\"frames\":").Append(frames).Append(",\"hips\":[").Append(jh).Append("],\"q\":{");
                bool first = true;
                foreach (Joint j in order)
                {
                    js.Append(first ? "" : ",").Append('"').Append(j.name).Append("\":[").Append(jq[j.name]).Append(']');
                    first = false;
                }
                js.Append("}}");
                File.WriteAllText(jsonPath, js.ToString());
            }
        }
        finally
        {
            if (handler != null) handler.Dispose();
            UnityEngine.Object.DestroyImmediate(go);
        }
    }

    static string Norm(string s)
    {
        s = s.ToLowerInvariant().Replace("hand.", "");
        var sb = new StringBuilder();
        foreach (char c in s) if (char.IsLetterOrDigit(c) || c == '-') sb.Append(c);
        return sb.ToString();
    }

    static void WriteJoint(StringBuilder sb, Joint j, int depth, List<Joint> order)
    {
        order.Add(j);
        string ind = new string(' ', depth * 2);
        Vector3 off = j.parent == null ? Vector3.zero : j.restP - j.parent.restP;
        sb.Append(ind).Append(j.parent == null ? "ROOT " : "JOINT ").Append(j.name).Append('\n').Append(ind).Append("{\n");
        sb.Append(ind).Append("  OFFSET ").Append(F(off)).Append('\n');
        sb.Append(ind).Append(j.parent == null
            ? "  CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation\n"
            : "  CHANNELS 3 Zrotation Xrotation Yrotation\n");
        if (j.kids.Count == 0)
        {
            Vector3 d = off.sqrMagnitude > 1e-8f ? off.normalized * 0.03f : new Vector3(0, 0.03f, 0);
            sb.Append(ind).Append("  End Site\n").Append(ind).Append("  {\n").Append(ind).Append("    OFFSET ").Append(F(d)).Append('\n').Append(ind).Append("  }\n");
        }
        foreach (Joint k in j.kids) WriteJoint(sb, k, depth + 1, order);
        sb.Append(ind).Append("}\n");
    }

    static string F(Vector3 v)
    {
        return v.x.ToString("F5", Inv) + " " + v.y.ToString("F5", Inv) + " " + v.z.ToString("F5", Inv);
    }
}
#endif
