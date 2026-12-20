// Copied into <project>/Assets/Editor/WebSpike/. Batchmode entry: WebSpikePrepare.Run
// Opens Assets/scene.unity, bakes + strips a clone of the Airi avatar, writes Assets/WebSpike/Spike.unity,
// camera.json and materials.json under -spikeOut (default: E:/linktree/docs/avatar-spike).
#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.Rendering;

public static class WebSpikePrepare
{
    const string SpikeScene = "Assets/WebSpike/Spike.unity";

    static string Arg(string name, string def)
    {
        var a = Environment.GetCommandLineArgs();
        for (int i = 0; i < a.Length - 1; i++) if (a[i] == name) { var v = a[i + 1]; if (v.Length > 1 && v[0] == '@' && System.IO.File.Exists(v.Substring(1))) v = System.IO.File.ReadAllText(v.Substring(1), System.Text.Encoding.UTF8).Trim(); return v; } // '@file' = read the value from a UTF-8 file (non-ASCII object names)
        return def;
    }
    static string outDirOverride;
    static readonly Dictionary<string, string> HumanMap = new Dictionary<string, string>();
    public static string OutDir() { var d = outDirOverride ?? Arg("-spikeOut", "E:/linktree/docs/avatar-spike"); Directory.CreateDirectory(d); return d; }

    static string Path_(Transform t) { var s = t.name; while (t.parent) { t = t.parent; s = t.name + "/" + s; } return s; }

    // All-outfits mode: every clothing/accessory renderer is activated before the NDMF bake and tagged "<group>|<name>" so the exporter
    // can emit one node per item (inactive ones included). Output: Assets/WebSpike/SpikeAll.unity, three/airi-all.glb, three/mats-all.json.
    static bool AllMode;
    static string[] BaseRoots = new string[0]; // other projects: parts of the base look kept in every outfit (e.g. the hair prefab), tagged "base|..."
    static string[] OutfitRoots = { "Gradation 2", "Black", "Airi_Black", "Black_Red", "5.Black", "Red", "Wholesome Lollipop" };
    static readonly Dictionary<string, string> BaseNames = new Dictionary<string, string> {
        {"earrings","base"},{"ELF EARS","base"},{"Dragon_horns","base"},{"back","base"},{"back side","base"},{"flont","base"},{"side","base"},{"side low","base"},{"Body","base"},{"Body all","base"},{"Plane","base"} };
    static readonly Dictionary<Material, string> OrigShader = new Dictionary<Material, string>();
    static string Slug; // per-outfit mode: one bake and one GLB per outfit (-outfit <slug>)
    static string Suffix { get { return Slug ?? "all"; } }
    static string ActiveSpike { get { return Slug != null ? "Assets/WebSpike/Spike_" + Slug + ".unity" : AllMode ? "Assets/WebSpike/SpikeAll.unity" : SpikeScene; } }

    // slug -> top-level object (child of the avatar root) that is kept; every other outfit root is DELETED before the bake.
    // "base" keeps nothing; "halo" keeps the halo object under the head.
    static Dictionary<string, string> SlugRoot = new Dictionary<string, string> {
        {"base",""},{"neko","Black"},{"comfy","Airi_Black"},{"serene","Black_Red"},{"succubus","5.Black"},{"santa","Red"},
        };

    // Other avatar projects (e.g. "airi white"): -scene <path>, -deleteRoots a,b,c (outfit roots present in that scene, all removed unless kept),
    // -root <name> (slug root to keep; with -prefab <path> that prefab is instantiated under the avatar as <name>).
    static string ScenePath { get { return Arg("-scene", "Assets/scene.unity"); } }
    static void ConfigureFromArgs()
    {
        var br = Arg("-baseRoots", null); if (br != null) BaseRoots = br.Split(new[] { '|' }, StringSplitOptions.RemoveEmptyEntries);
        var del = Arg("-deleteRoots", null);
        var root = Arg("-root", null);
        if (del != null) OutfitRoots = del.Split(new[] { '|' }, StringSplitOptions.RemoveEmptyEntries);
        if (root != null)
        {
            SlugRoot = new Dictionary<string, string>(SlugRoot);
            SlugRoot[Slug] = root == "-" ? "" : root;
            if (root != "-" && Array.IndexOf(OutfitRoots, root) < 0) OutfitRoots = OutfitRoots.Concat(new[] { root }).ToArray();
        }
    }

    // Batchmode entry: WebSpikePrepare.Outfit -outfit <slug>. Bake + strip + export one outfit on its own.
    public static void Outfit()
    {
        try
        {
            Slug = Arg("-outfit", null); ConfigureFromArgs(); if (Slug == null || !SlugRoot.ContainsKey(Slug)) throw new Exception("bad -outfit " + Slug);
            AllMode = true;
            RunInner();
            ExportGlbInner();
            EditorApplication.Exit(0);
        }
        catch (Exception e) { Debug.LogError("WebSpike Outfit failed: " + e); EditorApplication.Exit(1); }
    }


    // Foot diagnostic: components (MA/AAO/VRCFury) on the foot-related meshes and their parents, blendshapes with weights, lowest world Y.
    static void DiagFeet(GameObject clone, string tag)
    {
        string[] want = { "|Serene_Shoes", "|Serene_tights", "|Boots1", "|Stocking1", "base|Body all" };
        foreach (var x in clone.GetComponentsInChildren<SkinnedMeshRenderer>(true).Where(x => want.Any(w => x.name.EndsWith(w) || x.name == w.TrimStart('|'))))
        {
            var comps = new List<string>();
            for (var t = x.transform; t && t != clone.transform.parent; t = t.parent)
                foreach (var c in t.GetComponents<Component>())
                    if (c && !(c is Transform) && !(c is SkinnedMeshRenderer) && !(c is MeshFilter) && (c.GetType().Namespace ?? "").Length > 0 && !(c.GetType().Namespace ?? "").StartsWith("UnityEngine") && !c.GetType().Name.StartsWith("VRCPhysBone") && !c.GetType().Name.StartsWith("PortableDynamic") && !c.GetType().Name.StartsWith("VRCContact"))
                        comps.Add(t.name + ":" + c.GetType().Name);
            Debug.Log("WebSpike: FEET " + tag + " " + x.name + " comps=[" + string.Join(", ", comps.Distinct()) + "]");
            if (tag == "PRE")
                foreach (var mb in x.GetComponents<MonoBehaviour>().Where(m => m && (m.GetType().Name == "ModularAvatarShapeChanger" || m.GetType().Name == "ModularAvatarBlendshapeSync")))
                {
                    var kv = new List<string>(); var it = new SerializedObject(mb).GetIterator();
                    while (it.Next(true))
                    {
                        if (it.propertyType == SerializedPropertyType.String && !string.IsNullOrEmpty(it.stringValue)) kv.Add(it.propertyPath + "=" + it.stringValue);
                        else if (it.propertyType == SerializedPropertyType.Float) kv.Add(it.propertyPath + "=" + it.floatValue);
                        else if (it.propertyType == SerializedPropertyType.Enum) kv.Add(it.propertyPath + "=" + it.enumDisplayNames[it.enumValueIndex]);
                        else if (it.propertyType == SerializedPropertyType.ObjectReference && it.objectReferenceValue) kv.Add(it.propertyPath + "->" + it.objectReferenceValue.name);
                    }
                    Debug.Log("WebSpike: FEET PRE " + mb.GetType().Name + " on " + x.name + ": " + string.Join(" ; ", kv));
                }
            var mesh = x.sharedMesh; if (!mesh) continue;
            var bs = new List<string>();
            for (int i = 0; i < mesh.blendShapeCount; i++)
            {
                var n = mesh.GetBlendShapeName(i); float w = x.GetBlendShapeWeight(i);
                bool kw = System.Text.RegularExpressions.Regex.IsMatch(n, "heel|shoe|boot|foot|feet|shrink|toe|leg|ヒール|靴|足|ハイヒール|hide|delete", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                if (w > 0 || kw) bs.Add(n + "=" + w.ToString("0"));
            }
            Debug.Log("WebSpike: FEET " + tag + " " + x.name + " blendshapes(" + mesh.blendShapeCount + ") active/kw: " + string.Join(", ", bs));
            if (tag == "PRE" && (x.name.EndsWith("|Serene_tights") || x.name.EndsWith("base|Body all")))
                for (int bi = 0; bi < mesh.blendShapeCount; bi++)
                {
                    var bn = mesh.GetBlendShapeName(bi);
                    if (!System.Text.RegularExpressions.Regex.IsMatch(bn, "heel|toe|foot|ankle", System.Text.RegularExpressions.RegexOptions.IgnoreCase) || bn.StartsWith("Toenail")) continue;
                    var dv = new Vector3[mesh.vertexCount]; mesh.GetBlendShapeFrameVertices(bi, mesh.GetBlendShapeFrameCount(bi) - 1, dv, null, null);
                    var vs0 = mesh.vertices; float toeDy = 0, heelDy = 0; int tn = 0, hn = 0;
                    for (int vi = 0; vi < vs0.Length; vi++)
                    {
                        var wp = x.transform.TransformPoint(vs0[vi]); if (wp.y > 0.12f) continue;
                        var wd = x.transform.TransformVector(dv[vi]);
                        if (wp.z > 0.06f) { toeDy += wd.y; tn++; } else if (wp.z < 0f) { heelDy += wd.y; hn++; }
                    }
                    Debug.Log("WebSpike: FEET SHAPE " + x.name + " '" + bn + "' toe dy=" + (tn > 0 ? toeDy / tn : 0).ToString("0.000") + " (n=" + tn + ") heel dy=" + (hn > 0 ? heelDy / hn : 0).ToString("0.000") + " (n=" + hn + ")");
                }
            var tmpM = new Mesh(); x.BakeMesh(tmpM, true); var vs = tmpM.vertices; float minY = 1e9f; var m = Matrix4x4.TRS(x.transform.position, x.transform.rotation, Vector3.one);
            foreach (var v in vs) minY = Mathf.Min(minY, m.MultiplyPoint3x4(v).y);
            Debug.Log("WebSpike: FEET " + tag + " " + x.name + " lowestY=" + minY.ToString("0.0000") + " verts=" + vs.Length);
            UnityEngine.Object.DestroyImmediate(tmpM);
        }
    }

    static void SetupOutfit(GameObject avatar)
    {
        var keep = SlugRoot[Slug];
        // other projects keep outfit prefabs under a container; bring every outfit root up to be a direct child of the avatar (as in Airi Crimson)
        foreach (var n in OutfitRoots)
        {
            Transform found = null;
            foreach (var t in avatar.GetComponentsInChildren<Transform>(true)) if (t != avatar.transform && t.name == n && t.parent != avatar.transform) { found = t; break; }
            if (found && !avatar.transform.Find(n)) { Debug.Log("WebSpike: OUTFIT reparent " + n + " from " + Path_(found.parent)); found.SetParent(avatar.transform, true); }
        }
        foreach (var n in BaseRoots)
        {
            Transform found = null;
            foreach (var t in avatar.GetComponentsInChildren<Transform>(true)) if (t != avatar.transform && t.name == n && t.parent != avatar.transform) { found = t; break; }
            if (found && !avatar.transform.Find(n)) { Debug.Log("WebSpike: BASE reparent " + n + " from " + Path_(found.parent)); found.SetParent(avatar.transform, true); }
            var bt = avatar.transform.Find(n);
            if (bt && Arg("-sceneState", null) != null) bt.gameObject.SetActive(true); // a base part that is off in the scene (e.g. always-on gloves)
        }
        // 1. delete (not deactivate) every other outfit, so none of their MA/AAO body-hiding components can run
        foreach (var n in OutfitRoots)
        {
            if (n == keep) continue;
            var t = avatar.transform.Find(n);
            if (t) { Debug.Log("WebSpike: OUTFIT delete root " + n); UnityEngine.Object.DestroyImmediate(t.gameObject); }
        }
        // 2. "on" state as VRChat applies it: sample the "<item> Toggled" clip of every item of the kept outfit (object states + body blendshapes)
        if (keep != "")
        {
            var clipByName = new Dictionary<string, AnimationClip>();
            foreach (var g in AssetDatabase.FindAssets("t:AnimationClip Toggled"))
            {
                var path = AssetDatabase.GUIDToAssetPath(g);
                var c = AssetDatabase.LoadAssetAtPath<AnimationClip>(path);
                if (c && c.name.EndsWith(" Toggled") && !clipByName.ContainsKey(c.name)) clipByName[c.name] = c;
            }
            var root = avatar.transform.Find(keep);
            if (root && Arg("-sceneState", null) != null) for (var up = root; up && up != avatar.transform; up = up.parent) up.gameObject.SetActive(true); // the kept root may be inactive in the scene (other projects)
            if (root)
                foreach (var t in root.GetComponentsInChildren<Transform>(true))
                {
                    if (t == root) continue;
                    AnimationClip c;
                    if (clipByName.TryGetValue(t.name + " Toggled", out c))
                    {
                        // Sampling a clip that only toggles m_IsActive displaced the base meshes (SampleAnimation on the avatar root
                        // resets the humanoid pose), and all objects of the outfit are activated below anyway. Sample only clips with other curves.
                        if (AnimationUtility.GetCurveBindings(c).Any(x => x.propertyName != "m_IsActive")) c.SampleAnimation(avatar, 0f);
                        var bs = AnimationUtility.GetCurveBindings(c).Select(b => b.propertyName + "@" + b.path).ToArray();
                        Debug.Log("WebSpike: OUTFIT sampled '" + c.name + "' curves=" + string.Join(" ; ", bs));
                    }
                    else if (t.GetComponent<Renderer>()) Debug.Log("WebSpike: OUTFIT no Toggled clip for " + t.name);
                }
        }
        // Heeled footwear (Santa boots) is modelled for the "High heels_ON" foot pose: the avatar's heel toggle sets that blendshape on the
        // body, and the outfits' Blendshape Sync / Shape Changer assume it. The FX toggle clips do not carry it, so apply it here (before the NDMF bake).
        // -heels on|off (other projects): same thing for any slug. off = flat shoes (the default Airi foot points its toes 3.3 cm down and they poke through flat soles).
        var heelsArg = Arg("-heels", null);
        if (Slug == "santa" || Slug == "serene" || heelsArg != null)
            foreach (var smr in avatar.GetComponentsInChildren<SkinnedMeshRenderer>(true))
            {
                var mesh = smr.sharedMesh; if (!mesh) continue;
                // santa: heeled boots -> ON=100. serene: platform sandals with a flat footbed -> the foot must be flat: ON=0, OFF=100 (OFF lifts the toes 3.3 cm).
                bool on = heelsArg != null ? heelsArg == "on" : Slug == "santa";
                int hi = mesh.GetBlendShapeIndex("High heels_ON");
                if (hi >= 0) { smr.SetBlendShapeWeight(hi, on ? 100f : 0f); Debug.Log("WebSpike: OUTFIT heels_ON=" + (on ? 100 : 0) + " on " + smr.name); }
                int ho = mesh.GetBlendShapeIndex("High heels_OFF");
                if (ho >= 0) { smr.SetBlendShapeWeight(ho, on ? 0f : 100f); Debug.Log("WebSpike: OUTFIT heels_OFF=" + (on ? 0 : 100) + " on " + smr.name); }
                int ht = mesh.GetBlendShapeIndex("High heels_Toe");
                if (ht >= 0) { smr.SetBlendShapeWeight(ht, 0f); Debug.Log("WebSpike: OUTFIT heels_Toe=0 on " + smr.name); }
            }
        TagAndActivate(avatar);
    }


    public static void PrepareAll() { AllMode = true; Run(); }
    public static void ExportAll() { AllMode = true; ExportGlb(); }

    static void TagAndActivate(GameObject avatar)
    {
        int tagged = 0;
        foreach (var rd in avatar.GetComponentsInChildren<Renderer>(true))
        {
            var rel = RelPath(avatar.transform, rd.transform);
            var top = rel.Contains("/") ? rel.Substring(0, rel.IndexOf('/')) : rel;
            string group = null;
            if (Array.IndexOf(OutfitRoots, top) >= 0) group = top;
            else if (Array.IndexOf(BaseRoots, top) >= 0) group = "base";
            else if ((top == "Body" || top == "Body all" || top == "Armature") && BaseNames.ContainsKey(rd.name)
                     && !(top == "Armature" && !rel.Contains("/Head/")) && !rel.Contains("RealKiss") && !rel.Contains("Nameplate")) group = BaseNames[rd.name];
            if (group == null) continue;
            if (Arg("-sceneState", null) != null && !rd.gameObject.activeInHierarchy) continue; // other projects: keep what is on in the scene (default VRChat state), not every variant
            if (rd is ParticleSystemRenderer || rd is TrailRenderer || rd is LineRenderer) continue;
            for (var t = rd.transform; t && t != avatar.transform; t = t.parent) t.gameObject.SetActive(true);
            rd.enabled = true;
            rd.gameObject.name = group + "|" + rd.name;
            tagged++;
        }
        Debug.Log("WebSpike: ALL tagged+activated " + tagged + " renderers");
    }

    public static void Run()
    {
        try { RunInner(); EditorApplication.Exit(0); }
        catch (Exception e) { Debug.LogError("WebSpikePrepare failed: " + e); EditorApplication.Exit(1); }
    }

    static void RunInner()
    {
        var scene = EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
        // 1. find avatar root
        var candidates = new List<GameObject>();
        foreach (var root in scene.GetRootGameObjects())
            foreach (var mb in root.GetComponentsInChildren<MonoBehaviour>(true))
                if (mb != null && mb.GetType().Name == "VRCAvatarDescriptor") candidates.Add(mb.gameObject);
        foreach (var c in candidates) Debug.Log($"WebSpike: avatar candidate '{c.name}' active={c.activeInHierarchy} path={Path_(c.transform)}");
        var avatar = candidates.FirstOrDefault(c => c.name.Contains("Airi") && c.activeInHierarchy)
                  ?? candidates.FirstOrDefault(c => c.activeInHierarchy)
                  ?? candidates.FirstOrDefault();
        if (avatar == null) throw new Exception("no VRCAvatarDescriptor in scene");
        Debug.Log("WebSpike: using avatar " + avatar.name);

        var clone = UnityEngine.Object.Instantiate(avatar);
        clone.name = "Airi_Baked";
        clone.SetActive(true);
        clone.transform.SetPositionAndRotation(Vector3.zero, Quaternion.identity);
        var prefabArg = Arg("-prefab", null);
        if (prefabArg != null && Slug != null)
        {
            if (prefabArg.Length == 32) prefabArg = AssetDatabase.GUIDToAssetPath(prefabArg); // a guid avoids non-ASCII folder names on the command line
            var pf = AssetDatabase.LoadAssetAtPath<GameObject>(prefabArg); if (!pf) throw new Exception("prefab not found " + prefabArg);
            var inst = (GameObject)PrefabUtility.InstantiatePrefab(pf, clone.transform);
            inst.name = SlugRoot[Slug]; inst.SetActive(true); inst.transform.localPosition = Vector3.zero; inst.transform.localRotation = Quaternion.identity;
            Debug.Log("WebSpike: OUTFIT instantiated " + prefabArg + " as " + inst.name);
        }
        var basePf = Arg("-basePrefab", null); // guid:Name|guid:Name -> prefabs instantiated as base parts (hair etc.), name them in -baseRoots
        if (basePf != null)
            foreach (var item in basePf.Split('|'))
            {
                var kv = item.Split(':'); var bpath = kv[0].Length == 32 ? AssetDatabase.GUIDToAssetPath(kv[0]) : kv[0];
                var bpf = AssetDatabase.LoadAssetAtPath<GameObject>(bpath); if (!bpf) throw new Exception("base prefab not found " + bpath);
                var binst = (GameObject)PrefabUtility.InstantiatePrefab(bpf, clone.transform);
                binst.name = kv[1]; if (kv.Length > 2 && kv[2].Contains('=')) { foreach (var pr in kv[2].Split(',')) { var nm = pr.Split('='); var bm = AssetDatabase.LoadAssetAtPath<Material>(AssetDatabase.GUIDToAssetPath(nm[1])); if (!bm) continue; foreach (var br in binst.GetComponentsInChildren<Renderer>(true)) if (br.name == nm[0]) { var ms = br.sharedMaterials; for (int mi = 0; mi < ms.Length; mi++) ms[mi] = bm; br.sharedMaterials = ms; } } } else if (kv.Length > 2) { var bmat = AssetDatabase.LoadAssetAtPath<Material>(AssetDatabase.GUIDToAssetPath(kv[2])); if (bmat) foreach (var br in binst.GetComponentsInChildren<Renderer>(true)) { var ms = br.sharedMaterials; for (int mi = 0; mi < ms.Length; mi++) ms[mi] = bmat; br.sharedMaterials = ms; } } binst.SetActive(true); binst.transform.localPosition = Vector3.zero; binst.transform.localRotation = Quaternion.identity;
            }
        if (Slug != null) SetupOutfit(clone); else if (AllMode) TagAndActivate(clone);
        var preTagged = new HashSet<string>(clone.GetComponentsInChildren<Renderer>(true).Where(x => x.name.Contains("|")).Select(x => x.name));

        if (AllMode) { DiagFeet(clone, "PRE"); var an0 = clone.GetComponent<Animator>(); if (an0 && an0.avatar && an0.avatar.isHuman) foreach (var hb in new[] { HumanBodyBones.LeftFoot, HumanBodyBones.LeftToes, HumanBodyBones.LeftLowerLeg }) { var ft = an0.GetBoneTransform(hb); if (ft) Debug.Log("WebSpike: FEET BONE " + hb + " pos=" + ft.position.ToString("0.000") + " euler=" + ft.rotation.eulerAngles.ToString("0.0")); } }
        // 2. bake (NDMF / Modular Avatar)
        string bake = "none";
        try
        {
            var t = AppDomain.CurrentDomain.GetAssemblies().SelectMany(a => { try { return a.GetTypes(); } catch { return new Type[0]; } })
                .FirstOrDefault(x => x.FullName == "nadena.dev.ndmf.AvatarProcessor");
            var m = t?.GetMethod("ProcessAvatar", BindingFlags.Public | BindingFlags.Static, null, new[] { typeof(GameObject) }, null);
            if (m != null) { m.Invoke(null, new object[] { clone }); bake = "nadena.dev.ndmf.AvatarProcessor.ProcessAvatar"; }
            else Debug.LogWarning("WebSpike: NDMF AvatarProcessor.ProcessAvatar not found");
        }
        catch (Exception e) { Debug.LogError("WebSpike: NDMF bake failed: " + (e.InnerException ?? e)); }
        Debug.Log("WebSpike: bake method = " + bake);

        if (AllMode)
        {
            var now = clone.GetComponentsInChildren<Renderer>(true).Where(x => x.name.Contains("|")).ToDictionary(x => x.name, x => x, StringComparer.Ordinal);
            foreach (var n in preTagged)
            {
                Renderer rr;
                if (!now.TryGetValue(n, out rr)) { Debug.Log("WebSpike: FATE missing after bake: " + n); continue; }
                int vc = 0; var smr = rr as SkinnedMeshRenderer; if (smr && smr.sharedMesh) vc = smr.sharedMesh.vertexCount; else { var mf = rr.GetComponent<MeshFilter>(); if (mf && mf.sharedMesh) vc = mf.sharedMesh.vertexCount; }
                Debug.Log("WebSpike: FATE " + n + " activeInHierarchy=" + rr.gameObject.activeInHierarchy + " enabled=" + rr.enabled + " verts=" + vc);
            }
            foreach (var x in now.Keys) if (!preTagged.Contains(x)) Debug.Log("WebSpike: FATE new after bake: " + x);
        }

        if (AllMode) DiagFeet(clone, "POST");
        if (AllMode)
        {
            // The bake leaves some alternative items inactive (Succubus Sailor_Skirt_A and tail_A), and the step below deletes inactive objects.
            foreach (var x in clone.GetComponentsInChildren<Renderer>(true).Where(x => x.name.Contains("|")))
                for (var t = x.transform; t && t != clone.transform; t = t.parent) if (!t.gameObject.activeSelf) { Debug.Log("WebSpike: FATE reactivate " + t.name); t.gameObject.SetActive(true); }
        }

        if (AllMode)
        {
            // pose diagnostic: how far each bone is from its bind pose (large values = bone moved/mis-parented, mesh deforms)
            foreach (var x in clone.GetComponentsInChildren<SkinnedMeshRenderer>(true).Where(x => x.name.Contains("|") && x.sharedMesh))
            {
                var bones = x.bones; var bp = x.sharedMesh.bindposes; var dev = new List<KeyValuePair<float, string>>();
                for (int i = 0; i < bones.Length && i < bp.Length; i++)
                {
                    if (!bones[i]) { dev.Add(new KeyValuePair<float, string>(99f, "(null bone " + i + ")")); continue; }
                    var m = x.transform.worldToLocalMatrix * bones[i].localToWorldMatrix * bp[i]; // identity when the bone is at its bind pose
                    float d = (m.GetColumn(3) - new Vector4(0, 0, 0, 1)).magnitude + (m.GetColumn(0) - new Vector4(1, 0, 0, 0)).magnitude;
                    if (d > 0.03f) dev.Add(new KeyValuePair<float, string>(d, Path_(bones[i]).Replace("Airi_Baked/", "") + "(" + bones[i].name + ")"));
                }
                dev.Sort((p1, p2) => p2.Key.CompareTo(p1.Key));
                Debug.Log("WebSpike: POSE " + x.name + " bones=" + bones.Length + " moved=" + dev.Count + " rootBone=" + (x.rootBone ? x.rootBone.name : "null") + " top: " + string.Join(" | ", dev.Take(4).Select(k => k.Key.ToString("0.00") + " " + k.Value)));
            }
        }

        if (AllMode)
        {
            // component census on every skinned bone of the suspicious items and on its ancestors up to the Hips (constraints, PhysBones, MA/VRCFury)
            var seenB = new HashSet<Transform>();
            foreach (var x in clone.GetComponentsInChildren<SkinnedMeshRenderer>(true).Where(x => x.name.Contains("|") && (x.name.EndsWith("|Cape1") || x.name.EndsWith("|Bikini1") || x.name.EndsWith("|tail_A") || x.name.EndsWith("|Stocking"))))
            {
                Debug.Log("WebSpike: COMP mesh " + x.name + " rootBone=" + (x.rootBone ? Path_(x.rootBone) : "null") + " meshParent=" + Path_(x.transform));
                foreach (var b0 in x.bones)
                    for (var t = b0; t && t != clone.transform; t = t.parent)
                    {
                        if (!seenB.Add(t)) break;
                        var comps = t.GetComponents<Component>().Where(c => c && !(c is Transform)).Select(c => c.GetType().Name).ToArray();
                        if (comps.Length > 0) Debug.Log("WebSpike: COMP " + Path_(t).Replace("Airi_Baked/", "") + " : " + string.Join(", ", comps));
                    }
            }
        }

        if (Arg("-bindfix", null) != null)
        {
            // Experimental fallback (OFF by default, it exploded Santa and did nothing for Succubus). Pose fix: the item's own (non-humanoid) bones sit at raw prefab/physbone rest poses (collar across the mouth, tail in front of the face).
            // Put them back in the pose the mesh was authored in: bone world = meshToWorld * inverse(bindpose). Humanoid bones keep the body's pose.
            var human = new HashSet<Transform>();
            var an = clone.GetComponent<Animator>();
            if (an && an.avatar && an.avatar.isHuman)
                for (int hb = 0; hb < (int)HumanBodyBones.LastBone; hb++) { var ht = an.GetBoneTransform((HumanBodyBones)hb); if (ht) human.Add(ht); }
            var target = new Dictionary<Transform, Matrix4x4>();
            foreach (var x in clone.GetComponentsInChildren<SkinnedMeshRenderer>(true).Where(x => x.name.Contains("|") && !x.name.StartsWith("base|") && x.sharedMesh))
            {
                var bp = x.sharedMesh.bindposes; var bs = x.bones;
                for (int i = 0; i < bs.Length && i < bp.Length; i++)
                    if (bs[i] && !human.Contains(bs[i]) && !target.ContainsKey(bs[i])) target[bs[i]] = x.transform.localToWorldMatrix * bp[i].inverse;
            }
            Func<Transform, int> depth = t => { int d = 0; for (; t.parent; t = t.parent) d++; return d; };
            foreach (var kv in target.OrderBy(k => depth(k.Key)))
            {
                var t = kv.Key; var m = kv.Value;
                t.position = m.GetColumn(3); t.rotation = m.rotation;
                var pl = t.parent ? t.parent.lossyScale : Vector3.one; var ts = m.lossyScale;
                t.localScale = new Vector3(ts.x / Mathf.Max(pl.x, 1e-5f), ts.y / Mathf.Max(pl.y, 1e-5f), ts.z / Mathf.Max(pl.z, 1e-5f));
            }
            Debug.Log("WebSpike: BINDFIX set " + target.Count + " non-humanoid bones to bind pose for " + Slug);
        }

        if (AllMode)
        {
            // which bones carry the weight of the suspicious meshes, and where are they versus where the bindpose says they should be
            foreach (var x in clone.GetComponentsInChildren<SkinnedMeshRenderer>(true).Where(x => x.name.EndsWith("|Cape1") && x.sharedMesh))
            {
                var bw = x.sharedMesh.GetAllBoneWeights(); var tot = new float[x.bones.Length];
                foreach (var w in bw) if (w.boneIndex < tot.Length) tot[w.boneIndex] += w.weight;
                var bp = x.sharedMesh.bindposes;
                foreach (var i in Enumerable.Range(0, tot.Length).OrderByDescending(i => tot[i]).Take(12))
                {
                    var b0 = x.bones[i]; if (!b0) continue;
                    var want = (x.transform.localToWorldMatrix * bp[i].inverse).GetColumn(3);
                    Debug.Log("WebSpike: WEIGHT Cape1 " + tot[i].ToString("0") + " " + Path_(b0).Replace("Airi_Baked/", "") + " actual=" + b0.position.ToString("0.000") + " bind=" + ((Vector3)want).ToString("0.000"));
                }
            }
        }

        // humanoid reference points before stripping the Animator
        float headTop = 1.55f, kneeY = 0.5f;
        var anim = clone.GetComponent<Animator>();
        if (anim && anim.avatar && anim.avatar.isHuman)
        {
            // Unity humanoid bone -> transform name (the avatar's own names, e.g. "Left arm"), for the skinned export's scene extras
            HumanMap.Clear();
            for (int hb = 0; hb < (int)HumanBodyBones.LastBone; hb++) { var ht = anim.GetBoneTransform((HumanBodyBones)hb); if (ht) HumanMap[((HumanBodyBones)hb).ToString()] = ht.name; }
            var head = anim.GetBoneTransform(HumanBodyBones.Head); var knee = anim.GetBoneTransform(HumanBodyBones.LeftLowerLeg);
            if (head) headTop = head.position.y + 0.22f;
            if (knee) kneeY = knee.position.y;
        }
        else Debug.LogWarning("WebSpike: no humanoid animator after bake; using default framing");

        // 3. strip: inactive objects (default-off outfits), non-Unity components, animators
        int removedGo = 0;
        foreach (var tr in clone.GetComponentsInChildren<Transform>(true).Where(x => x != clone.transform && !x.gameObject.activeSelf).ToArray())
            if (tr && !tr.GetComponentsInChildren<Light>(true).Any()) { UnityEngine.Object.DestroyImmediate(tr.gameObject); removedGo++; }
        Debug.Log($"WebSpike: removed {removedGo} inactive objects");
        var removed = new Dictionary<string, int>();
        for (int pass = 0; pass < 4; pass++)
            foreach (var c in clone.GetComponentsInChildren<Component>(true))
            {
                if (c == null || c is Transform) continue;
                var ty = c.GetType();
                bool nonUnity = ty.Namespace == null || !ty.Namespace.StartsWith("UnityEngine");
                if (nonUnity || c is Animator)
                {
                    var key = ty.FullName;
                    try { UnityEngine.Object.DestroyImmediate(c); removed[key] = (removed.ContainsKey(key) ? removed[key] : 0) + 1; } catch { }
                }
            }
        foreach (var kv in removed.OrderByDescending(k => k.Value)) Debug.Log($"WebSpike: stripped {kv.Value} x {kv.Key}");

        // 4b. prune what is not part of the look: SPS/NSFW plug, nameplate, UI, gizmo spheres, particles, non-PCSS lights.
        // Renderers are removed as components (not objects) because the PCSS lights sit under gizmo spheres.
        int prunedR = 0;
        var dropNames = new HashSet<string> { "Dildo", "Nameplate lil Fury", "UI" };
        foreach (var r in clone.GetComponentsInChildren<Renderer>(true))
        {
            var rn = r.name.Contains("|") ? r.name.Substring(r.name.IndexOf('|') + 1) : r.name;
            bool drop = r is ParticleSystemRenderer || r is TrailRenderer || r is LineRenderer || dropNames.Contains(rn);
            foreach (var mt in r.sharedMaterials)
                if (mt && mt.shader && (mt.shader.name == "Standard" || mt.shader.name.Contains("Particles") || mt.shader.name == "VRChat/Mobile/Toon Standard")) drop = true;
            if (!drop) continue;
            var go = r.gameObject;
            Debug.Log("WebSpike: prune renderer " + Path_(go.transform));
            UnityEngine.Object.DestroyImmediate(r);
            var mf = go.GetComponent<MeshFilter>(); if (mf) UnityEngine.Object.DestroyImmediate(mf);
            var ps = go.GetComponent<ParticleSystem>(); if (ps) UnityEngine.Object.DestroyImmediate(ps);
            prunedR++;
        }
        foreach (var l in clone.GetComponentsInChildren<Light>(true))
        {
            var pth = Path_(l.transform);
            if (!pth.Contains("/SelfLight/") && !pth.Contains("/OptionalLight/")) { Debug.Log("WebSpike: prune light " + pth); UnityEngine.Object.DestroyImmediate(l); }
        }
        Debug.Log("WebSpike: pruned renderers = " + prunedR);

        // 5. tessellation -> plain lts
        int swaps = 0;
        var mats = new List<Material>();
        foreach (var r in clone.GetComponentsInChildren<Renderer>(true))
            foreach (var mat in r.sharedMaterials) if (mat && !mats.Contains(mat)) mats.Add(mat);
        foreach (var mat in mats) OrigShader[mat] = mat.shader ? mat.shader.name : "";
        foreach (var mat in mats)
        {
            if (AllMode && mat.shader && mat.shader.name.EndsWith("lilToonMulti"))
            {
                var to = Shader.Find("lilToon");
                Debug.Log("WebSpike: swap Multi '" + mat.name + "' " + mat.shader.name + " -> " + (to ? to.name : "(not found)"));
                if (to) { mat.shader = to; swaps++; }
            }
            if (mat.shader && mat.shader.name.Contains("Tessellation"))
            {
                var to = Shader.Find(mat.shader.name.Replace("Tessellation/", "").Replace("Tessellation", ""));
                Debug.Log($"WebSpike: swap '{mat.name}' {mat.shader.name} -> {(to ? to.name : "(not found)")}");
                if (to) { mat.shader = to; swaps++; if (AssetDatabase.Contains(mat)) EditorUtility.SetDirty(mat); }
            }
        }
        Debug.Log("WebSpike: tess swaps = " + swaps);
        var census = mats.GroupBy(m => m.shader ? m.shader.name : "(null)").OrderByDescending(g => g.Count());
        foreach (var g in census) Debug.Log($"WebSpike: shader census {g.Count()} x {g.Key}");

        // 6. materials.json
        DumpMaterials(clone, mats, null, AllMode ? "materials-" + Suffix + ".json" : "materials.json");

        // 4. scene
        AssetDatabase.SaveAssets();
        var spike = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Additive);
        SceneManager.MoveGameObjectToScene(clone, spike);
        EditorSceneManager.CloseScene(scene, true);
        SceneManager.SetActiveScene(spike);

        // keep the PCSS lights that came with the avatar; report them
        var lights = clone.GetComponentsInChildren<Light>(true);
        foreach (var l in lights) Debug.Log($"WebSpike: avatar light '{Path_(l.transform)}' type={l.type} intensity={l.intensity} shadows={l.shadows} cookie={(l.cookie ? l.cookie.name : "-")} enabled={l.enabled}");
        // No extra directional light: PCSS4lilToon zeroes normal directional light colour; the avatar's own SelfLight spot is the key light.
        RenderSettings.ambientMode = AmbientMode.Flat;
        RenderSettings.ambientLight = new Color(0.55f, 0.55f, 0.58f);
        RenderSettings.skybox = null;

        // camera: head to knees, 720x1040 (hero slot 360x520 @2x)
        float fov = 20f, aspect = 360f / 520f;
        float cy = (headTop + kneeY) * 0.5f, h = (headTop - kneeY) * 1.12f;
        float dist = h * 0.5f / Mathf.Tan(fov * 0.5f * Mathf.Deg2Rad);
        var camGo = new GameObject("SpikeCamera");
        var cam = camGo.AddComponent<Camera>();
        cam.fieldOfView = fov; cam.nearClipPlane = 0.1f; cam.farClipPlane = 50f;
        cam.clearFlags = CameraClearFlags.SolidColor;
        ColorUtility.TryParseHtmlString("#16131a", out var bg); cam.backgroundColor = bg;
        camGo.transform.position = new Vector3(0f, cy, dist);
        camGo.transform.rotation = Quaternion.Euler(0f, 180f, 0f);
        camGo.tag = "MainCamera";
        var p = camGo.transform.position; var q = camGo.transform.rotation; var eul = q.eulerAngles;
        if (!AllMode) File.WriteAllText(Path.Combine(OutDir(), "camera.json"),
            "{\n" +
            $"  \"position\": [{F(p.x)}, {F(p.y)}, {F(p.z)}],\n" +
            $"  \"rotationEuler\": [{F(eul.x)}, {F(eul.y)}, {F(eul.z)}],\n" +
            $"  \"rotationQuat\": [{F(q.x)}, {F(q.y)}, {F(q.z)}, {F(q.w)}],\n" +
            $"  \"lookAt\": [0, {F(cy)}, 0],\n" +
            $"  \"verticalFovDeg\": {F(fov)}, \"aspect\": {F(aspect)}, \"near\": 0.1, \"far\": 50,\n" +
            $"  \"resolution\": [720, 1040], \"cssSize\": [360, 520], \"clearColor\": \"#16131a\",\n" +
            $"  \"headTopY\": {F(headTop)}, \"kneeY\": {F(kneeY)},\n" +
            $"  \"ambient\": [0.55, 0.55, 0.58], \"colorSpace\": \"{PlayerSettings.colorSpace}\"\n" +
            "}\n");

        clone.AddComponent<Turntable>();

        Directory.CreateDirectory("Assets/WebSpike");
        EditorSceneManager.SaveScene(spike, ActiveSpike);
        Debug.Log("WebSpike: saved " + ActiveSpike);
    }

    static string F(float v) => v.ToString("0.#####", System.Globalization.CultureInfo.InvariantCulture);

    // Several shop materials share a name ("Red_clone" x4 with different shaders): the GLB and mats json must key them uniquely.
    static readonly Dictionary<Material, string> UniqueName = new Dictionary<Material, string>();
    static string UName(Material m) { string n; return UniqueName.TryGetValue(m, out n) ? n : m.name; }
    static void AssignUniqueNames(IEnumerable<Material> ms)
    {
        var used = new HashSet<string>();
        foreach (var m in ms) { var n = m.name; int k = 2; while (!used.Add(n)) n = m.name + "#" + k++; UniqueName[m] = n; }
    }

    static string J(string s) => "\"" + (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\n", " ") + "\"";

    static void DumpMaterials(GameObject root, List<Material> mats, Func<Texture, string> texMap, string fileName)
    {
        var users = new Dictionary<Material, List<string>>();
        foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            foreach (var m in r.sharedMaterials) if (m) { if (!users.ContainsKey(m)) users[m] = new List<string>(); users[m].Add(r.name); }
        var sb = new StringBuilder("[\n");
        bool firstM = true;
        foreach (var m in mats)
        {
            if (!firstM) sb.Append(",\n");
            firstM = false;
            var sh = m.shader;
            sb.Append("{\"name\":" + J(UName(m)) + ",\"shader\":" + J(sh ? sh.name : "") + ",\"origShader\":" + J(OrigShader.ContainsKey(m) ? OrigShader[m] : (sh ? sh.name : "")) + ",\"renderQueue\":" + m.renderQueue + ",\"queue\":" + m.renderQueue +
                      ",\"keywords\":[" + string.Join(",", m.shaderKeywords.Select(J)) + "],\"renderers\":[" +
                      string.Join(",", (users.ContainsKey(m) ? users[m] : new List<string>()).Distinct().Select(J)) + "],\"props\":{");
            if (sh)
            {
                bool first = true;
                for (int i = 0; i < sh.GetPropertyCount(); i++)
                {
                    var n = sh.GetPropertyName(i); string v = null;
                    switch (sh.GetPropertyType(i))
                    {
                        case ShaderPropertyType.Float: case ShaderPropertyType.Range: v = F(m.GetFloat(n)); break;
                        case ShaderPropertyType.Int: v = m.GetInteger(n).ToString(); break;
                        case ShaderPropertyType.Color: { var c = m.GetColor(n); v = $"[{F(c.r)},{F(c.g)},{F(c.b)},{F(c.a)}]"; break; }
                        case ShaderPropertyType.Vector: { var c = m.GetVector(n); v = $"[{F(c.x)},{F(c.y)},{F(c.z)},{F(c.w)}]"; break; }
                        case ShaderPropertyType.Texture:
                            { var t = m.GetTexture(n); if (t) v = "{\"tex\":" + J(texMap != null ? texMap(t) : AssetDatabase.GetAssetPath(t)) + ",\"scale\":[" + F(m.GetTextureScale(n).x) + "," + F(m.GetTextureScale(n).y) + "],\"offset\":[" + F(m.GetTextureOffset(n).x) + "," + F(m.GetTextureOffset(n).y) + "]}"; break; }
                    }
                    if (v == null) continue;
                    if (!first) sb.Append(",");
                    first = false;
                    sb.Append(J(n) + ":" + v);
                }
            }
            sb.Append("}}");
        }
        sb.Append("\n]\n");
        File.WriteAllText(Path.Combine(OutDir(), fileName), sb.ToString());
        Debug.Log("WebSpike: " + fileName + " written, " + mats.Count + " materials");
    }

    // ---------------- outfit inventory (batchmode entry: WebSpikePrepare.Inventory) ----------------
    [Serializable] class InvRenderer { public string path, mesh, prefabNearest, prefabOutermost, childOfRoot; public bool activeSelf, activeInHierarchy, enabled, skinned; public string[] materials; public string[] shaders; }
    [Serializable] class InvChild { public string name, prefab; public bool activeSelf; public int renderers; public int descendants; }
    [Serializable] class InvToggle { public string source, layer, clip, path, value; }
    [Serializable] class InvRaw { public string component, onObject; public string[] kv; }
    [Serializable] class InvMenu { public string menu, name, type, parameter, subMenu; }
    [Serializable] class InvRoot { public string name, path; public bool active; public List<InvChild> children = new List<InvChild>(); public List<InvRenderer> renderers = new List<InvRenderer>(); public List<InvToggle> fxToggles = new List<InvToggle>(); public List<InvMenu> menus = new List<InvMenu>(); public List<InvRaw> vrcfuryMa = new List<InvRaw>(); }
    [Serializable] class InvAll { public List<InvRoot> roots = new List<InvRoot>(); }

    public static void Inventory()
    {
        try { InventoryInner(); EditorApplication.Exit(0); }
        catch (Exception e) { Debug.LogError("WebSpike Inventory failed: " + e); EditorApplication.Exit(1); }
    }

    static string PrefabPath(GameObject go, bool outermost)
    {
        var r = outermost ? PrefabUtility.GetOutermostPrefabInstanceRoot(go) : PrefabUtility.GetNearestPrefabInstanceRoot(go);
        if (!r) return "";
        var src = PrefabUtility.GetCorrespondingObjectFromSource(r);
        return src ? AssetDatabase.GetAssetPath(src) : "";
    }

    static string RelPath(Transform root, Transform t)
    {
        if (t == root) return "";
        var s = t.name; t = t.parent;
        while (t && t != root) { s = t.name + "/" + s; t = t.parent; }
        return s;
    }

    static void CollectMenu(UnityEngine.Object menu, InvRoot r, HashSet<UnityEngine.Object> seen, int depth)
    {
        if (!menu || !seen.Add(menu) || depth > 6) return;
        var so = new SerializedObject(menu);
        var ctrls = so.FindProperty("controls");
        if (ctrls == null) return;
        for (int i = 0; i < ctrls.arraySize; i++)
        {
            var c = ctrls.GetArrayElementAtIndex(i);
            var sub = c.FindPropertyRelative("subMenu");
            var par = c.FindPropertyRelative("parameter");
            var ty = c.FindPropertyRelative("type");
            r.menus.Add(new InvMenu { menu = menu.name, name = c.FindPropertyRelative("name").stringValue, type = (ty.enumValueIndex >= 0 && ty.enumValueIndex < ty.enumDisplayNames.Length) ? ty.enumDisplayNames[ty.enumValueIndex] : "?",
                parameter = par != null ? par.FindPropertyRelative("name").stringValue : "", subMenu = sub != null && sub.objectReferenceValue ? sub.objectReferenceValue.name : "" });
            if (sub != null && sub.objectReferenceValue) CollectMenu(sub.objectReferenceValue, r, seen, depth + 1);
        }
    }

    static void CollectClips(UnityEngine.Object ctrl, InvRoot r)
    {
        var clips = new HashSet<AnimationClip>();
        foreach (var o in AssetDatabase.LoadAllAssetsAtPath(AssetDatabase.GetAssetPath(ctrl)))
        {
            if (o is AnimationClip ac) clips.Add(ac);
            else if (o != null && o.GetType().Name == "AnimatorState")
            {
                var m = new SerializedObject(o).FindProperty("m_Motion");
                if (m != null && m.objectReferenceValue is AnimationClip c2) clips.Add(c2);
            }
            else if (o != null && o.GetType().Name == "BlendTree")
            {
                var cp = new SerializedObject(o).FindProperty("m_Childs");
                for (int i = 0; cp != null && i < cp.arraySize; i++)
                    if (cp.GetArrayElementAtIndex(i).FindPropertyRelative("m_Motion").objectReferenceValue is AnimationClip c3) clips.Add(c3);
            }
        }
        foreach (var clip in clips)
            foreach (var b in AnimationUtility.GetCurveBindings(clip))
                if (b.propertyName == "m_IsActive" && b.type == typeof(GameObject))
                {
                    var curve = AnimationUtility.GetEditorCurve(clip, b);
                    float v = curve != null && curve.length > 0 ? curve.keys[curve.length - 1].value : -1;
                    r.fxToggles.Add(new InvToggle { source = "FX", layer = ctrl.name, clip = clip.name, path = b.path, value = v.ToString() });
                }
    }

    static void InventoryInner()
    {
        var scene = EditorSceneManager.OpenScene(ScenePath, OpenSceneMode.Single);
        var all = new InvAll();
        var found = new List<GameObject>();
        foreach (var root in scene.GetRootGameObjects())
            foreach (var mb in root.GetComponentsInChildren<MonoBehaviour>(true))
                if (mb != null && mb.GetType().Name == "VRCAvatarDescriptor") found.Add(mb.gameObject);
        foreach (var av in found)
        {
            var r = new InvRoot { name = av.name, path = Path_(av.transform), active = av.activeInHierarchy };
            Debug.Log("WebSpike: INV avatar '" + av.name + "' active=" + av.activeInHierarchy + " path=" + r.path);
            foreach (Transform ch in av.transform)
            {
                var rs = ch.GetComponentsInChildren<Renderer>(true);
                r.children.Add(new InvChild { name = ch.name, activeSelf = ch.gameObject.activeSelf, renderers = rs.Length, descendants = ch.GetComponentsInChildren<Transform>(true).Length - 1, prefab = PrefabPath(ch.gameObject, true) });
            }
            foreach (var rd in av.GetComponentsInChildren<Renderer>(true))
            {
                string mesh = "";
                if (rd is SkinnedMeshRenderer s && s.sharedMesh) mesh = s.sharedMesh.name; else { var mf = rd.GetComponent<MeshFilter>(); if (mf && mf.sharedMesh) mesh = mf.sharedMesh.name; }
                var rel = RelPath(av.transform, rd.transform);
                r.renderers.Add(new InvRenderer { path = rel, mesh = mesh, activeSelf = rd.gameObject.activeSelf, activeInHierarchy = rd.gameObject.activeInHierarchy, enabled = rd.enabled, skinned = rd is SkinnedMeshRenderer,
                    prefabNearest = PrefabPath(rd.gameObject, false), prefabOutermost = PrefabPath(rd.gameObject, true),
                    materials = rd.sharedMaterials.Select(m => m ? m.name : "").ToArray(), shaders = rd.sharedMaterials.Select(m => m && m.shader ? m.shader.name : "").ToArray(),
                    childOfRoot = rel.Contains("/") ? rel.Substring(0, rel.IndexOf('/')) : rel });
            }
            foreach (var d in av.GetComponents<MonoBehaviour>().Where(m => m && m.GetType().Name == "VRCAvatarDescriptor"))
            {
                var so = new SerializedObject(d);
                var layers = so.FindProperty("baseAnimationLayers");
                if (layers != null)
                    for (int i = 0; i < layers.arraySize; i++)
                    {
                        var ctrl = layers.GetArrayElementAtIndex(i).FindPropertyRelative("animatorController").objectReferenceValue;
                        if (ctrl) { Debug.Log("WebSpike: INV layer controller " + ctrl.name); CollectClips(ctrl, r); }
                    }
                var menu = so.FindProperty("expressionsMenu");
                if (menu != null && menu.objectReferenceValue) CollectMenu(menu.objectReferenceValue, r, new HashSet<UnityEngine.Object>(), 0);
            }
            foreach (var mb in av.GetComponentsInChildren<MonoBehaviour>(true))
            {
                if (!mb) continue;
                var tn = mb.GetType().FullName;
                if (!(tn.Contains("VRCFury") || tn.StartsWith("VF.") || tn.Contains("ModularAvatar"))) continue;
                var kv = new List<string>();
                try
                {
                    var so = new SerializedObject(mb); var it = so.GetIterator();
                    while (it.Next(true))
                    {
                        if (it.propertyType == SerializedPropertyType.String && !string.IsNullOrEmpty(it.stringValue)) kv.Add(it.propertyPath + "=" + it.stringValue);
                        else if (it.propertyType == SerializedPropertyType.ObjectReference && it.objectReferenceValue)
                        {
                            var o = it.objectReferenceValue; string v = o.name;
                            if (o is GameObject g && g.scene.IsValid()) v = "GO:" + RelPath(av.transform, g.transform);
                            else if (o is Component cc && cc.gameObject.scene.IsValid()) v = "GO:" + RelPath(av.transform, cc.transform);
                            kv.Add(it.propertyPath + "->" + v);
                        }
                        else if (it.propertyType == SerializedPropertyType.ManagedReference && !string.IsNullOrEmpty(it.managedReferenceFullTypename)) kv.Add(it.propertyPath + ":" + it.managedReferenceFullTypename);
                    }
                }
                catch (Exception e) { kv.Add("ERR " + e.Message); }
                if (kv.Count > 0) r.vrcfuryMa.Add(new InvRaw { component = tn, onObject = RelPath(av.transform, mb.transform), kv = kv.ToArray() });
            }
            all.roots.Add(r);
        }
        File.WriteAllText(Path.Combine(OutDir(), "outfits-inventory.json"), JsonUtility.ToJson(all, true));
        Debug.Log("WebSpike: outfits-inventory.json written, roots=" + all.roots.Count);
    }

    // ---- minimal GLB exporter (no UniGLTF / FBX Exporter in the project). Rest pose, static, world space, x mirrored for glTF. ----
    public static void ExportGlb()
    {
        try { ExportGlbInner(); EditorApplication.Exit(0); }
        catch (Exception e) { Debug.LogError("WebSpike ExportGlb failed: " + e); EditorApplication.Exit(1); }
    }

    static readonly Dictionary<string, string> texCache = new Dictionary<string, string>();

    static string ExportTex(Texture t, string dir)
    {
        if (t == null || t.dimension != UnityEngine.Rendering.TextureDimension.Tex2D) return "";
        var key = AssetDatabase.GetAssetPath(t) + "#" + t.name + "#" + t.GetInstanceID();
        if (texCache.TryGetValue(key, out var f)) return f;
        var safe = new string(t.name.Select(c => char.IsLetterOrDigit(c) && c < 128 ? c : '_').ToArray());
        var name = safe + "_" + ((AssetDatabase.GetAssetPath(t) + "#" + t.name + "#" + t.width + "x" + t.height).GetHashCode() & 0xFFFFFF).ToString("x") + ".png";
        int w = Mathf.Min(t.width, 1024), h = Mathf.Min(t.height, 1024);
        bool srgb = UnityEngine.Experimental.Rendering.GraphicsFormatUtility.IsSRGBFormat(t.graphicsFormat);
        var rt = RenderTexture.GetTemporary(w, h, 0, RenderTextureFormat.ARGB32, srgb ? RenderTextureReadWrite.sRGB : RenderTextureReadWrite.Linear);
        Graphics.Blit(t, rt);
        var prev = RenderTexture.active; RenderTexture.active = rt;
        var tex = new Texture2D(w, h, TextureFormat.RGBA32, false, !srgb);
        tex.ReadPixels(new Rect(0, 0, w, h), 0, 0); tex.Apply();
        RenderTexture.active = prev; RenderTexture.ReleaseTemporary(rt);
        File.WriteAllBytes(Path.Combine(dir, name), tex.EncodeToPNG());
        UnityEngine.Object.DestroyImmediate(tex);
        texCache[key] = "tex/" + name;
        return "tex/" + name;
    }

    // Footwear fixes applied in the exporter (world Y, metres).
    // serene: platform sandals with a flat footbed at y~0.059 (sole 0.025-0.059); the flat foot's lowest vertex is at 0.019, so the whole avatar except the shoes
    // is raised by 4 cm (the "High heels_ON" pose points the foot down through the sole, so it is not used here).
    static float sereneRaise;
    static float FootRaise(string name) { return Slug == "serene" && !name.Contains("Serene_Shoes") ? sereneRaise : 0f; }
    // santa: the stocking mesh has a flat foot that is wider than the heeled boot and shows through its upper; the boot shaft (upper to 0.236, fur trim to 0.28) covers everything below ~0.275 m; the cut must clear the rim or the stocking z-fights with the leather.
    static float ClipBelowY(string name)
    {
        if (Slug != "santa") return -1e9f;
        if (name.EndsWith("|Stocking1")) return 0.275f;
        // leftover Body-all leg triangles (the Shape Changer deletes by blendshape, so jagged remnants survive) poke through the stocking as white patches
        if (name == "base|Body all") return 0.50f;
        return -1e9f;
    }

    static void ExportGlbInner()
    {
        EditorSceneManager.OpenScene(ActiveSpike, OpenSceneMode.Single);
        var root = GameObject.Find("Airi_Baked");
        var outDir = Path.Combine(OutDir(), "three"); var texDir = Path.Combine(outDir, "tex");
        Directory.CreateDirectory(texDir);

        var bin = new MemoryStream(); var bw = new BinaryWriter(bin);
        var views = new List<string>(); var accs = new List<string>();
        Func<byte[], int, int> View = (data, target) =>
        {
            while (bin.Length % 4 != 0) bw.Write((byte)0);
            long off = bin.Length; bw.Write(data);
            views.Add("{\"buffer\":0,\"byteOffset\":" + off + ",\"byteLength\":" + data.Length + ",\"target\":" + target + "}");
            return views.Count - 1;
        };
        Func<int, int, int, string, string, int> Acc = (view, comp, count, type, minmax) =>
        {
            accs.Add("{\"bufferView\":" + view + ",\"componentType\":" + comp + ",\"count\":" + count + ",\"type\":\"" + type + "\"" + minmax + "}");
            return accs.Count - 1;
        };
        Func<float[], byte[]> Bytes = a => { var b = new byte[a.Length * 4]; Buffer.BlockCopy(a, 0, b, 0, b.Length); return b; };
        Func<int[], byte[]> BytesI = a => { var b = new byte[a.Length * 4]; Buffer.BlockCopy(a, 0, b, 0, b.Length); return b; };

        if (Slug == "serene")
        {
            // raise = footbed top (0.059) - lowest vertex of the baked tights foot
            var tights = root.GetComponentsInChildren<SkinnedMeshRenderer>(false).FirstOrDefault(x => x.name.EndsWith("|Serene_tights"));
            if (tights) { var tm = new Mesh(); tights.BakeMesh(tm, true); float mY = 1e9f; var tw = Matrix4x4.TRS(tights.transform.position, tights.transform.rotation, Vector3.one); foreach (var v in tm.vertices) mY = Mathf.Min(mY, tw.MultiplyPoint3x4(v).y); sereneRaise = 0.059f - mY; Debug.Log("WebSpike: FEET serene tights lowestY=" + mY.ToString("0.0000") + " raise=" + sereneRaise.ToString("0.0000")); UnityEngine.Object.DestroyImmediate(tm); }
        }
        var matIndex = new Dictionary<Material, int>(); var matList = new List<Material>();
        var meshesJson = new List<string>(); var nodesJson = new List<string>();
        int totalTris = 0, totalVerts = 0;

        foreach (var r in root.GetComponentsInChildren<Renderer>(false))
        {
            if (!r.enabled) continue;
            if (AllMode && !r.name.Contains("|")) continue;
            // tail_B is the alternative "tail curled up in front of the face" variant of the Succubus tail (tail_A hangs behind): not exported
            if (Slug == "succubus" && r.name.EndsWith("|tail_B")) continue;
            // Sailor_Skirt_A/B are alternatives (B has an MA ObjectToggle that switches A off; both are off by default in the scene): export A only
            if (Slug == "succubus" && r.name.EndsWith("|Sailor_Skirt_B")) continue;
            Mesh mesh; Matrix4x4 toWorld; Mesh tmp = null;
            if (r is SkinnedMeshRenderer smr)
            {
                if (!smr.sharedMesh) continue;
                if (Slug == "santa" && r.name.EndsWith("|Cape1") && Arg("-capemode", "skinned") == "skinned")
                {
                    // skinned pose lifted by the neck/chest bones' offset (Chest +4.6 cm y, -3 cm z versus the authored bind pose): move it back down onto the shoulders
                    tmp = new Mesh(); smr.BakeMesh(tmp, true); mesh = tmp;
                    toWorld = Matrix4x4.TRS(smr.transform.position + new Vector3(0f, -0.075f, 0.03f), smr.transform.rotation, Vector3.one);
                }
                else if (Slug == "santa" && r.name.EndsWith("|Cape1"))
                {
                    // Cape1 is bound to the humanoid Chest/Neck/shoulders, which sit ~5 cm higher/forward on Airi than in the pose the cape was authored in,
                    // so skinning lifts the fur collar to the mouth. Export it in its authored (bind) pose instead of the skinned one.
                    mesh = smr.sharedMesh; toWorld = smr.transform.localToWorldMatrix;
                }
                else
                {
                    tmp = new Mesh(); smr.BakeMesh(tmp, true); mesh = tmp;
                    toWorld = Matrix4x4.TRS(smr.transform.position, smr.transform.rotation, Vector3.one);
                }
            }
            else
            {
                var mf = r.GetComponent<MeshFilter>(); if (!mf || !mf.sharedMesh) continue;
                mesh = mf.sharedMesh; toWorld = r.transform.localToWorldMatrix;
            }
            int vc = mesh.vertexCount; if (vc == 0) continue;
            var vs = mesh.vertices; var ns = mesh.normals; var uv = mesh.uv;
            float raiseY = FootRaise(r.name), clipY = ClipBelowY(r.name);
            var pos = new float[vc * 3]; var nor = new float[vc * 3]; var uvs = new float[vc * 2];
            Vector3 mn = new Vector3(1e9f, 1e9f, 1e9f), mx = -mn;
            for (int i = 0; i < vc; i++)
            {
                var w = toWorld.MultiplyPoint3x4(vs[i]); w.x = -w.x;
                w.y += raiseY;
                if (Slug == "serene" && r.name.EndsWith("|Serene_tights") && w.z > 0.03f && w.y < 0.2f)
                {
                    // toe box: the tights' instep is up to 8 mm taller than the sandal's front strap and pokes through it. Flatten the foot above the footbed
                    // (0.059) in front of the ankle, with a ramp between z=0.03 and 0.07.
                    float k = Mathf.Clamp01((w.z - 0.03f) / 0.04f);
                    w.y = 0.059f + (w.y - 0.059f) * Mathf.Lerp(1f, 0.4f, k);
                }
                pos[i * 3] = w.x; pos[i * 3 + 1] = w.y; pos[i * 3 + 2] = w.z;
                mn = Vector3.Min(mn, w); mx = Vector3.Max(mx, w);
                if (ns.Length == vc) { var nw = toWorld.MultiplyVector(ns[i]).normalized; nor[i * 3] = -nw.x; nor[i * 3 + 1] = nw.y; nor[i * 3 + 2] = nw.z; }
                if (uv.Length == vc) { uvs[i * 2] = uv[i].x; uvs[i * 2 + 1] = 1f - uv[i].y; }
            }
            int vPos = Acc(View(Bytes(pos), 34962), 5126, vc, "VEC3", ",\"min\":[" + F(mn.x) + "," + F(mn.y) + "," + F(mn.z) + "],\"max\":[" + F(mx.x) + "," + F(mx.y) + "," + F(mx.z) + "]");
            int vNor = Acc(View(Bytes(nor), 34962), 5126, vc, "VEC3", "");
            int vUv = Acc(View(Bytes(uvs), 34962), 5126, vc, "VEC2", "");
            var prims = new List<string>();
            var mats = r.sharedMaterials;
            for (int sm = 0; sm < mesh.subMeshCount && sm < mats.Length; sm++)
            {
                if (!mats[sm] || mesh.GetTopology(sm) != MeshTopology.Triangles) continue;
                var idx = mesh.GetIndices(sm);
                for (int i = 0; i + 2 < idx.Length; i += 3) { var t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
                if (clipY > -1e8f)
                {
                    var keep = new List<int>();
                    for (int i = 0; i + 2 < idx.Length; i += 3)
                        if ((pos[idx[i] * 3 + 1] + pos[idx[i + 1] * 3 + 1] + pos[idx[i + 2] * 3 + 1]) / 3f >= clipY) { keep.Add(idx[i]); keep.Add(idx[i + 1]); keep.Add(idx[i + 2]); }
                    idx = keep.ToArray(); if (idx.Length == 0) continue;
                }
                if (!matIndex.ContainsKey(mats[sm])) { matIndex[mats[sm]] = matList.Count; matList.Add(mats[sm]); }
                int vi = Acc(View(BytesI(idx), 34963), 5125, idx.Length, "SCALAR", "");
                prims.Add("{\"attributes\":{\"POSITION\":" + vPos + ",\"NORMAL\":" + vNor + ",\"TEXCOORD_0\":" + vUv + "},\"indices\":" + vi + ",\"material\":" + matIndex[mats[sm]] + "}");
                totalTris += idx.Length / 3;
            }
            if (tmp) UnityEngine.Object.DestroyImmediate(tmp);
            if (prims.Count == 0) continue;
            totalVerts += vc;
            {
                string extras = "";
                if (r.name.Contains("|")) { var ix = r.name.IndexOf('|'); extras = ",\"extras\":{\"group\":" + J(r.name.Substring(0, ix)) + ",\"item\":" + J(r.name.Substring(ix + 1)) + ",\"id\":" + J(r.name) + "}"; }
                nodesJson.Add("{\"mesh\":" + meshesJson.Count + ",\"name\":" + J(r.name) + extras + "}");
            }
            meshesJson.Add("{\"name\":" + J(r.name) + ",\"primitives\":[" + string.Join(",", prims) + "]}");
        }
        while (bin.Length % 4 != 0) bw.Write((byte)0);

        AssignUniqueNames(matList);
        var json = "{\"asset\":{\"version\":\"2.0\",\"generator\":\"WebSpikePrepare\"},\"scene\":0,\"scenes\":[{\"nodes\":[" +
            string.Join(",", Enumerable.Range(0, nodesJson.Count).Select(i => i.ToString()).ToArray()) + "]}],\"nodes\":[" + string.Join(",", nodesJson) +
            "],\"meshes\":[" + string.Join(",", meshesJson) + "],\"materials\":[" + string.Join(",", matList.Select(m => "{\"name\":" + J(UName(m)) + "}").ToArray()) +
            "],\"accessors\":[" + string.Join(",", accs) + "],\"bufferViews\":[" + string.Join(",", views) + "],\"buffers\":[{\"byteLength\":" + bin.Length + "}]}";
        var jb = Encoding.UTF8.GetBytes(json);
        int jpad = (4 - jb.Length % 4) % 4;
        var binBytes = bin.ToArray();
        using (var fs = File.Create(Path.Combine(outDir, AllMode ? "airi-" + Suffix + ".glb" : "airi.glb")))
        using (var w = new BinaryWriter(fs))
        {
            w.Write(0x46546C67); w.Write(2); w.Write(12 + 8 + jb.Length + jpad + 8 + binBytes.Length);
            w.Write(jb.Length + jpad); w.Write(0x4E4F534A); w.Write(jb); for (int i = 0; i < jpad; i++) w.Write((byte)0x20);
            w.Write(binBytes.Length); w.Write(0x004E4942); w.Write(binBytes);
        }
        Debug.Log("WebSpike: airi.glb written, " + meshesJson.Count + " meshes, " + totalVerts + " verts, " + totalTris + " tris, " + matList.Count + " materials");

        // dependency closure of the spike scene, for `avatar.py extract` (the VRChat SDK cannot be built for WebGL, so the WebGL build
        // happens in a clean project that only contains what the scene needs)
        var deps = AssetDatabase.GetDependencies(ActiveSpike, true).Where(d => !d.EndsWith(".cs")).ToArray();
        if (!AllMode) File.WriteAllLines(Path.Combine(OutDir(), "deps.txt"), deps);
        Debug.Log("WebSpike: deps.txt " + deps.Length + " assets");

        // lilToon props + exported textures for the three.js material
        DumpMaterials(root, matList, t => ExportTex(t, texDir), Path.Combine("three", AllMode ? "mats-" + Suffix + ".json" : "mats.json"));
    }

    // ---------------- skinned export (batchmode entry: WebSpikePrepare.ExportSkinned -outfit <slug> -out <dir>) ----------------
    // Same per-outfit bake as Outfit() (NDMF, strip, unique material names, serene foot fixes), but the avatar stays skinned: UniGLTF exports the
    // SkinnedMeshRenderers, the bone hierarchy (Unity names) and the blendshapes. The GLB carries no textures: every texture (incl. main and normal)
    // goes to <out>/tex/*.png and is referenced from <out>/mats.json, which is what the three.js lilToon material reads.
    public static void ExportSkinned()
    {
        try
        {
            Slug = Arg("-outfit", null); ConfigureFromArgs(); if (Slug == null || !SlugRoot.ContainsKey(Slug)) throw new Exception("bad -outfit " + Slug);
            var outDir = Arg("-out", null); if (outDir == null) throw new Exception("missing -out <dir>");
            Directory.CreateDirectory(outDir);
            outDirOverride = Path.Combine(outDir, "_bake"); // RunInner's materials-<slug>.json diagnostics land here, not in docs/avatar-spike
            AllMode = true;
            RunInner();
            ExportSkinnedInner(outDir);
            EditorApplication.Exit(0);
        }
        catch (Exception e) { Debug.LogError("WebSpike ExportSkinned failed: " + e); EditorApplication.Exit(1); }
    }

    // Bakes the current blendshape weights into a copy of the bind-pose mesh and drops those shapes (the pose bake used to do this for every mesh).
    // Returns the copy (or null when nothing is active).
    static Mesh BakeActiveShapes(SkinnedMeshRenderer smr)
    {
        var src = smr.sharedMesh; if (!src || src.blendShapeCount == 0) return null;
        var baked = new HashSet<int>();
        for (int i = 0; i < src.blendShapeCount; i++) if (Mathf.Abs(smr.GetBlendShapeWeight(i)) > 0.001f) baked.Add(i);
        if (baked.Count == 0) return null;
        var m = UnityEngine.Object.Instantiate(src); m.name = src.name;
        int vc = src.vertexCount; var vs = src.vertices; var ns = src.normals; bool hasN = ns.Length == vc;
        var dv = new Vector3[vc]; var dn = new Vector3[vc]; var dt = new Vector3[vc];
        foreach (var i in baked)
        {
            float w = smr.GetBlendShapeWeight(i); int fc = src.GetBlendShapeFrameCount(i);
            // frame weights are ascending; find the segment containing w (extrapolate past the last frame)
            int hi = 0; while (hi < fc - 1 && src.GetBlendShapeFrameWeight(i, hi) < w) hi++;
            float wHi = src.GetBlendShapeFrameWeight(i, hi), wLo = hi > 0 ? src.GetBlendShapeFrameWeight(i, hi - 1) : 0f;
            src.GetBlendShapeFrameVertices(i, hi, dv, dn, dt);
            var lv = new Vector3[vc]; var ln = new Vector3[vc];
            if (hi > 0) src.GetBlendShapeFrameVertices(i, hi - 1, lv, ln, new Vector3[vc]);
            float t = wHi > wLo ? (w - wLo) / (wHi - wLo) : 1f;
            for (int k = 0; k < vc; k++) { vs[k] += Vector3.LerpUnclamped(lv[k], dv[k], t); if (hasN) ns[k] += Vector3.LerpUnclamped(ln[k], dn[k], t); }
            Debug.Log("WebSpike: SKIN baked shape '" + src.GetBlendShapeName(i) + "'=" + w.ToString("0.#") + " into " + smr.name);
        }
        m.vertices = vs; if (hasN) m.normals = ns;
        m.ClearBlendShapes();
        for (int i = 0; i < src.blendShapeCount; i++)
        {
            if (baked.Contains(i)) continue;
            for (int f = 0; f < src.GetBlendShapeFrameCount(i); f++)
            {
                src.GetBlendShapeFrameVertices(i, f, dv, dn, dt);
                m.AddBlendShapeFrame(src.GetBlendShapeName(i), src.GetBlendShapeFrameWeight(i, f), dv, dn, dt);
            }
        }
        return m;
    }

    // Mesh-bind-space delta that moves vertex i by a world-space delta, using its dominant bone (the posed vertex is S * v_bind).
    static Vector3 BindDelta(SkinnedMeshRenderer smr, BoneWeight[] bw, Matrix4x4[] bp, int i, Vector3 dWorld)
    {
        var bones = smr.bones; int b = bw[i].boneIndex0;
        if (bones == null || b < 0 || b >= bones.Length || !bones[b]) return smr.transform.InverseTransformVector(dWorld);
        var S = smr.transform.worldToLocalMatrix * bones[b].localToWorldMatrix * bp[b];
        return S.inverse.MultiplyVector(smr.transform.InverseTransformVector(dWorld));
    }

    static Mesh Instantiate_(Mesh m) { var c = UnityEngine.Object.Instantiate(m); c.name = m.name; return c; }

    // glTF materials carry only the unique name; shading comes from mats.json (lilToon props + tex/).
    class NameOnlyMaterialExporter : UniGLTF.IMaterialExporter
    {
        public UniGLTF.glTFMaterial ExportMaterial(Material m, UniGLTF.ITextureExporter te, UniGLTF.GltfExportSettings s)
        {
            // extras.name keeps gltf-transform's dedup from merging these otherwise identical empty materials
            var dst = new UniGLTF.glTFMaterial { name = m.name, pbrMetallicRoughness = new UniGLTF.glTFPbrMetallicRoughness() };
            UniGLTF.glTFExtensionExport.GetOrCreate(ref dst.extras).Add("name", new ArraySegment<byte>(Encoding.UTF8.GetBytes(J(m.name))));
            return dst;
        }
    }

    static void ExportSkinnedInner(string outDir)
    {
        var root = GameObject.Find("Airi_Baked"); if (!root) throw new Exception("Airi_Baked not found in the active scene");
        var texDir = Path.Combine(outDir, "tex"); Directory.CreateDirectory(texDir);
        foreach (var f in Directory.GetFiles(texDir)) File.Delete(f);

        // keep only what is exported: tagged "<group>|<name>" renderers (drop the same alternates as the static export)
        foreach (var r in root.GetComponentsInChildren<Renderer>(true))
        {
            bool drop = !r.name.Contains("|") || (Slug == "succubus" && (r.name.EndsWith("|tail_B") || r.name.EndsWith("|Sailor_Skirt_B")));
            if (!drop) continue;
            var go = r.gameObject; UnityEngine.Object.DestroyImmediate(r);
            var mf = go.GetComponent<MeshFilter>(); if (mf) UnityEngine.Object.DestroyImmediate(mf);
        }
        var smrs = root.GetComponentsInChildren<SkinnedMeshRenderer>(true).Where(x => x.sharedMesh).ToList();
        foreach (var r in root.GetComponentsInChildren<Renderer>(true)) if (!(r is SkinnedMeshRenderer)) Debug.Log("WebSpike: SKIN static renderer " + Path_(r.transform) + " (" + r.GetType().Name + ")");

        // 1. bake active blendshape weights (e.g. serene High heels_OFF=100) into bind-pose copies, so they survive skinning
        foreach (var smr in smrs)
        {
            var m = BakeActiveShapes(smr); if (!m) continue;
            smr.sharedMesh = m;
            for (int i = 0; i < m.blendShapeCount; i++) smr.SetBlendShapeWeight(i, 0f);
        }

        // 2. serene foot fixes on the bind-pose vertices (the static exporter did this in world space after BakeMesh)
        if (Slug == "serene")
        {
            var tights = smrs.FirstOrDefault(x => x.name.EndsWith("|Serene_tights"));
            var shoes = smrs.FirstOrDefault(x => x.name.EndsWith("|Serene_Shoes"));
            if (!tights) throw new Exception("serene: Serene_tights not found");
            var tm = new Mesh(); tights.BakeMesh(tm, true);
            var tw = Matrix4x4.TRS(tights.transform.position, tights.transform.rotation, Vector3.one);
            var pv = tm.vertices; float mY = 1e9f;
            foreach (var v in pv) mY = Mathf.Min(mY, tw.MultiplyPoint3x4(v).y);
            sereneRaise = 0.059f - mY;
            Debug.Log("WebSpike: FEET serene tights lowestY=" + mY.ToString("0.0000") + " raise=" + sereneRaise.ToString("0.0000") + " shoes=" + (shoes ? Path_(shoes.transform) : "(none)"));
            // instep flatten: in the raised world pose, tights vertices in front of the ankle are squashed toward the footbed (0.059) with a ramp z 0.03..0.07
            {
                var mesh = Instantiate_(tights.sharedMesh); var vs = mesh.vertices; var bw = mesh.boneWeights; var bp = mesh.bindposes; int moved = 0;
                if (vs.Length != pv.Length) throw new Exception("serene: tights vertex count mismatch");
                for (int i = 0; i < vs.Length; i++)
                {
                    var w = tw.MultiplyPoint3x4(pv[i]); float wy = w.y + sereneRaise;
                    if (!(w.z > 0.03f && wy < 0.2f)) continue;
                    float k = Mathf.Clamp01((w.z - 0.03f) / 0.04f);
                    float ny = 0.059f + (wy - 0.059f) * Mathf.Lerp(1f, 0.4f, k);
                    vs[i] += BindDelta(tights, bw, bp, i, new Vector3(0f, ny - wy, 0f)); moved++;
                }
                mesh.vertices = vs; mesh.RecalculateBounds(); tights.sharedMesh = mesh;
                Debug.Log("WebSpike: FEET serene instep flatten moved " + moved + " tights vertices");
            }
            UnityEngine.Object.DestroyImmediate(tm);
            // platform raise: lift the skeleton (every skinned body/clothing mesh and bone-parented item rises with it) and push the shoes back down in bind space
            if (shoes)
            {
                var mesh = Instantiate_(shoes.sharedMesh); var vs = mesh.vertices; var bw = mesh.boneWeights; var bp = mesh.bindposes;
                for (int i = 0; i < vs.Length; i++) vs[i] += BindDelta(shoes, bw, bp, i, new Vector3(0f, -sereneRaise, 0f));
                mesh.vertices = vs; mesh.RecalculateBounds(); shoes.sharedMesh = mesh;
            }
            var arm = root.transform.Find("Armature"); if (!arm) throw new Exception("serene: no Armature under Airi_Baked");
            arm.position += new Vector3(0f, sereneRaise, 0f);
            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
                if (!(r is SkinnedMeshRenderer) && !r.transform.IsChildOf(arm) && !r.name.Contains("Serene_Shoes")) { r.transform.position += new Vector3(0f, sereneRaise, 0f); Debug.Log("WebSpike: FEET raised static " + r.name); }
        }

        // 3. unique material names via clones (never rename the project's materials), keyed identically in the GLB and mats.json
        var origMats = new List<Material>();
        foreach (var r in root.GetComponentsInChildren<Renderer>(true)) foreach (var m in r.sharedMaterials) if (m && !origMats.Contains(m)) origMats.Add(m);
        AssignUniqueNames(origMats);
        var cloneOf = new Dictionary<Material, Material>(); var clones = new List<Material>();
        foreach (var m in origMats)
        {
            Material c;
            try { c = new Material(m); c.name = UName(m); }
            catch (Exception)
            {
                // A material variant whose parent material is missing from the project (e.g. comfy's under_LIne: "missing parent with GUID") cannot be
                // copy-constructed (Unity throws a NullReference inside the name setter). Rebuild it from its shader and copy the properties by hand.
                if (!m.shader) throw;
                c = new Material(m.shader); c.CopyPropertiesFromMaterial(m); c.shaderKeywords = m.shaderKeywords; c.renderQueue = m.renderQueue; c.name = UName(m);
                Debug.Log("WebSpike: material '" + m.name + "' rebuilt from its shader (its parent material is missing)");
            }
            UniqueName[c] = c.name;
            OrigShader[c] = OrigShader.ContainsKey(m) ? OrigShader[m] : (m.shader ? m.shader.name : "");
            cloneOf[m] = c; clones.Add(c);
        }
        foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            r.sharedMaterials = r.sharedMaterials.Select(m => m ? cloneOf[m] : null).ToArray();
        foreach (var smr in root.GetComponentsInChildren<SkinnedMeshRenderer>(true))
        {
            var ms = smr.sharedMaterials;
            if (ms.All(x => x) && ms.Length >= smr.sharedMesh.subMeshCount) continue;
            Debug.LogWarning("WebSpike: SKIN renderer " + smr.name + " has " + ms.Count(x => !x) + " empty material slots of " + ms.Length + " (submeshes " + smr.sharedMesh.subMeshCount + ")");
        }

        // 4. all textures -> tex/*.png, mats.json (paths relative to <out>)
        outDirOverride = outDir;
        DumpMaterials(root, clones, t => ExportTex(t, texDir), "mats.json");

        // 5. UniGLTF export
        var settings = new UniGLTF.GltfExportSettings { InverseAxis = UniGLTF.Axes.X, UseSparseAccessorForMorphTarget = true, ExportOnlyBlendShapePosition = true };
        var data = new UniGLTF.ExportingGltfData();
        using (var exporter = new UniGLTF.gltfExporter(data, settings, materialExporter: new NameOnlyMaterialExporter()))
        {
            exporter.Prepare(root);
            exporter.Export();
        }
        var gltf = data.Gltf;
        // extras on the node (as in the spike) and its mesh: group / item / id = "<group>|<name>"
        int tagged = 0;
        foreach (var n in gltf.nodes)
        {
            if (n.mesh < 0 || !n.name.Contains("|")) continue;
            var ix = n.name.IndexOf('|');
            var ex = UniGLTF.glTFExtensionExport.GetOrCreate(ref n.extras);
            ex.Add("group", new ArraySegment<byte>(Encoding.UTF8.GetBytes(J(n.name.Substring(0, ix)))));
            ex.Add("item", new ArraySegment<byte>(Encoding.UTF8.GetBytes(J(n.name.Substring(ix + 1)))));
            ex.Add("id", new ArraySegment<byte>(Encoding.UTF8.GetBytes(J(n.name))));
            var mx = UniGLTF.glTFExtensionExport.GetOrCreate(ref gltf.meshes[n.mesh].extras);
            mx.Add("id", new ArraySegment<byte>(Encoding.UTF8.GetBytes(J(n.name))));
            tagged++;
        }
        // humanoid bone map (Unity HumanBodyBones name -> node name) on the scene, so the web side finds Hips/Head/arms whatever the rig calls them
        {
            var hx = UniGLTF.glTFExtensionExport.GetOrCreate(ref gltf.scenes[0].extras);
            hx.Add("humanoid", new ArraySegment<byte>(Encoding.UTF8.GetBytes("{" + string.Join(",", HumanMap.Select(kv => J(kv.Key) + ":" + J(kv.Value)).ToArray()) + "}")));
            Debug.Log("WebSpike: humanoid map " + HumanMap.Count + " bones");
        }
        var glbPath = Path.Combine(outDir, "airi.glb");
        File.WriteAllBytes(glbPath, data.ToGlbBytes());
        Debug.Log("WebSpike: airi.glb (skinned) written " + new FileInfo(glbPath).Length + " bytes, nodes=" + gltf.nodes.Count + " meshes=" + gltf.meshes.Count + " skins=" + gltf.skins.Count + " tagged=" + tagged + " materials=" + gltf.materials.Count);

        // blink-like morph targets (informational)
        var rx = new System.Text.RegularExpressions.Regex("blink|まばたき|eye_close|close", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        int blinkCount = 0, shapeCount = 0;
        foreach (var smr in root.GetComponentsInChildren<SkinnedMeshRenderer>(true))
        {
            shapeCount += smr.sharedMesh.blendShapeCount;
            for (int i = 0; i < smr.sharedMesh.blendShapeCount; i++)
            {
                var bn = smr.sharedMesh.GetBlendShapeName(i);
                if (rx.IsMatch(bn)) { Debug.Log("WebSpike: BLINK " + smr.name + " : " + bn); blinkCount++; }
            }
        }
        Debug.Log("WebSpike: BLINK total " + blinkCount + " of " + shapeCount + " morph targets");
    }
}
#endif
