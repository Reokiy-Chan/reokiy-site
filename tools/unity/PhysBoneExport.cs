// Copiar a <proyecto Unity>/Assets/Editor/WebSpike/PhysBoneExport.cs (junto a WebSpikePrepare.cs).
// Exporta los VRCPhysBone / VRCPhysBoneCollider (y DynamicBone si existe) del avatar a un JSON para que la web simule pelo/orejas/cintas con resortes.
// Todo por reflexion por nombre de tipo: compila aunque el SDK de VRChat no este referenciado. Unity 2022.3 (C# 9).
//   Menu:   Tools/Reokiy/Export PhysBones            (avatar seleccionado o el activo de la escena abierta, tal cual esta)
//   Batch:  Unity -batchmode -nographics -projectPath <p> -executeMethod Reokiy.PhysBoneExport.ExportCli -outfit <slug> -out <ruta/physbones.json> [-bake 0|1] [-scene Assets/scene.unity] -quit
#if UNITY_EDITOR
using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace Reokiy
{
    public static class PhysBoneExport
    {
        const string DefaultScene = "Assets/scene.unity";
        const string AvatarHint = "Airi"; // el avatar es "lilToon_Airi"
        // Misma tabla que WebSpikePrepare: slug -> objeto de outfit que se conserva (el resto de raices de outfit se borran). "" = ninguno.
        static Dictionary<string, string> SlugRoot = new Dictionary<string, string> {
            {"base",""},{"neko","Black"},{"comfy","Airi_Black"},{"serene","Black_Red"},{"succubus","5.Black"},{"santa","Red"} };
        static string[] OutfitRoots = { "Gradation 2", "Black", "Airi_Black", "Black_Red", "5.Black", "Red", "Wholesome Lollipop" };

        // ---------------- entradas ----------------
        [MenuItem("Tools/Reokiy/Export PhysBones")]
        public static void ExportMenu()
        {
            var avatar = Selection.activeGameObject;
            var dt = FindType("VRCAvatarDescriptor");
            if (avatar != null && dt != null)
            {
                var d = avatar.GetComponentInParent(dt); // si se selecciono un hijo, subir hasta el descriptor
                if (d) avatar = d.gameObject;
            }
            if (avatar == null) avatar = FindAvatarInScene(EditorSceneManager.GetActiveScene());
            if (avatar == null) { EditorUtility.DisplayDialog("PhysBones", "Selecciona el avatar (o abre la escena con lilToon_Airi).", "OK"); return; }
            var path = EditorUtility.SaveFilePanel("Guardar physbones.json", "", "physbones.json", "json");
            if (string.IsNullOrEmpty(path)) return;
            File.WriteAllText(path, Build(avatar, "manual"), new UTF8Encoding(false));
            Debug.Log("PhysBoneExport: escrito " + path);
        }

        // -outfit <slug> -out <ruta .json> [-bake 0|1 (def. 1)] [-scene <ruta>]
        public static void ExportCli()
        {
            try
            {
                var slug = Arg("-outfit", null);
                // otros proyectos (p. ej. "airi white"): -deleteRoots a|b|c (raices de outfit a borrar) y -root <nombre> (la que se conserva; "-" = ninguna)
                var del = Arg("-deleteRoots", null); if (del != null) OutfitRoots = del.Split(new[] { '|' }, StringSplitOptions.RemoveEmptyEntries);
                var rootArg = Arg("-root", null); if (rootArg != null && slug != null) { SlugRoot = new Dictionary<string, string>(SlugRoot); SlugRoot[slug] = rootArg == "-" ? "" : rootArg; }
                if (slug == null || !SlugRoot.ContainsKey(slug)) throw new Exception("-outfit invalido: " + slug + " (validos: " + string.Join(", ", SlugRoot.Keys.ToArray()) + ")");
                var outPath = Arg("-out", null); if (outPath == null) throw new Exception("falta -out <ruta/physbones.json>");
                if (!outPath.EndsWith(".json", StringComparison.OrdinalIgnoreCase)) outPath = Path.Combine(outPath, "physbones.json");
                var dir = Path.GetDirectoryName(Path.GetFullPath(outPath)); if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);
                bool bake = Arg("-bake", "1") != "0";

                var scene = EditorSceneManager.OpenScene(Arg("-scene", DefaultScene), OpenSceneMode.Single);
                var avatar = FindAvatarInScene(scene);
                if (avatar == null) throw new Exception("no se encontro VRCAvatarDescriptor en la escena");
                var clone = UnityEngine.Object.Instantiate(avatar);
                clone.name = avatar.name; // sin "(Clone)"
                clone.SetActive(true);
                clone.transform.SetPositionAndRotation(Vector3.zero, Quaternion.identity);
                var prefabArg = Arg("-prefab", null);
                if (prefabArg != null)
                {
                    if (prefabArg.Length == 32) prefabArg = AssetDatabase.GUIDToAssetPath(prefabArg);
                    var pf = AssetDatabase.LoadAssetAtPath<GameObject>(prefabArg); if (!pf) throw new Exception("prefab not found " + prefabArg);
                    var inst = (GameObject)PrefabUtility.InstantiatePrefab(pf, clone.transform);
                    inst.name = SlugRoot[slug]; inst.SetActive(true); inst.transform.localPosition = Vector3.zero; inst.transform.localRotation = Quaternion.identity;
                }
        var basePf = Arg("-basePrefab", null); // guid:Name|guid:Name -> prefabs instantiated as base parts (hair etc.), name them in -baseRoots
                if (basePf != null)
                    foreach (var item in basePf.Split('|'))
                    {
                        var kv = item.Split(':'); var bpath = kv[0].Length == 32 ? AssetDatabase.GUIDToAssetPath(kv[0]) : kv[0];
                        var bpf = AssetDatabase.LoadAssetAtPath<GameObject>(bpath); if (!bpf) throw new Exception("base prefab not found " + bpath);
                        var binst = (GameObject)PrefabUtility.InstantiatePrefab(bpf, clone.transform);
                        binst.name = kv[1]; if (kv.Length > 2) { var bmat = AssetDatabase.LoadAssetAtPath<Material>(AssetDatabase.GUIDToAssetPath(kv[2])); if (bmat) foreach (var br in binst.GetComponentsInChildren<Renderer>(true)) { var ms = br.sharedMaterials; for (int mi = 0; mi < ms.Length; mi++) ms[mi] = bmat; br.sharedMaterials = ms; } } binst.SetActive(true); binst.transform.localPosition = Vector3.zero; binst.transform.localRotation = Quaternion.identity;
                    }
                ApplyOutfit(clone, SlugRoot[slug]);
                if (bake) RunNdmf(clone);
                File.WriteAllText(outPath, Build(clone, slug), new UTF8Encoding(false));
                Debug.Log("PhysBoneExport: escrito " + outPath);
                EditorApplication.Exit(0);
            }
            catch (Exception e) { Debug.LogError("PhysBoneExport fallo: " + e); EditorApplication.Exit(1); }
        }

        static string Arg(string name, string def)
        {
            var a = Environment.GetCommandLineArgs();
            for (int i = 0; i < a.Length - 1; i++) if (a[i] == name) { var v = a[i + 1]; if (v.Length > 1 && v[0] == '@' && System.IO.File.Exists(v.Substring(1))) v = System.IO.File.ReadAllText(v.Substring(1), System.Text.Encoding.UTF8).Trim(); return v; } // '@file' = read the value from a UTF-8 file (non-ASCII object names)
            return def;
        }

        // ---------------- avatar / outfit / bake ----------------
        static Type FindType(string nameOrFull)
        {
            foreach (var asm in AppDomain.CurrentDomain.GetAssemblies())
            {
                Type[] types;
                try { types = asm.GetTypes(); }
                catch (ReflectionTypeLoadException e) { types = e.Types.Where(t => t != null).ToArray(); }
                catch { continue; }
                foreach (var t in types) if (t.FullName == nameOrFull || t.Name == nameOrFull) return t;
            }
            return null;
        }

        static GameObject FindAvatarInScene(UnityEngine.SceneManagement.Scene scene)
        {
            var cands = new List<GameObject>();
            foreach (var root in scene.GetRootGameObjects())
                foreach (var mb in root.GetComponentsInChildren<MonoBehaviour>(true))
                    if (mb != null && mb.GetType().Name == "VRCAvatarDescriptor") cands.Add(mb.gameObject);
            return cands.FirstOrDefault(c => c.name.Contains(AvatarHint) && c.activeInHierarchy) ?? cands.FirstOrDefault(c => c.activeInHierarchy) ?? cands.FirstOrDefault();
        }

        // Como WebSpikePrepare.SetupOutfit: borra las demas raices de outfit y activa la del outfit elegido (las de pelo/orejas/cintas son de "base" y no se tocan).
        static void ApplyOutfit(GameObject avatar, string keep)
        {
            foreach (var n in OutfitRoots)
            {
                if (n == keep) continue;
                Transform t = avatar.transform.Find(n);
                if (!t) foreach (var c in avatar.GetComponentsInChildren<Transform>(true)) if (c.name == n) { t = c; break; }
                if (t) { Debug.Log("PhysBoneExport: borrado outfit " + n); UnityEngine.Object.DestroyImmediate(t.gameObject); }
            }
            if (keep != "")
            {
                var root = avatar.transform.Find(keep);
                if (root) { foreach (var t in root.GetComponentsInChildren<Transform>(true)) t.gameObject.SetActive(true); }
                else Debug.LogWarning("PhysBoneExport: no existe el outfit " + keep);
            }
        }

        // Bake NDMF/Modular Avatar (renombra/fusiona huesos igual que antes del export a GLB), para que los nombres coincidan con los nodos del .glb.
        static void RunNdmf(GameObject clone)
        {
            try
            {
                var t = FindType("nadena.dev.ndmf.AvatarProcessor");
                var m = t == null ? null : t.GetMethod("ProcessAvatar", BindingFlags.Public | BindingFlags.Static, null, new[] { typeof(GameObject) }, null);
                if (m != null) { m.Invoke(null, new object[] { clone }); Debug.Log("PhysBoneExport: bake NDMF ok"); }
                else Debug.LogWarning("PhysBoneExport: NDMF AvatarProcessor.ProcessAvatar no encontrado (sin bake)");
            }
            catch (Exception e) { Debug.LogError("PhysBoneExport: bake NDMF fallo: " + (e.InnerException ?? e)); }
        }

        // ---------------- reflexion ----------------
        const BindingFlags BF = BindingFlags.Public | BindingFlags.Instance | BindingFlags.FlattenHierarchy;
        static object Get(object o, string name)
        {
            if (o == null) return null;
            var t = o.GetType();
            try
            {
                var f = t.GetField(name, BF); if (f != null) return f.GetValue(o);
                var p = t.GetProperty(name, BF); if (p != null && p.GetIndexParameters().Length == 0 && p.CanRead) return p.GetValue(o, null);
            }
            catch { }
            return null;
        }
        static bool TryF(object o, string name, out float v)
        {
            v = 0; var x = Get(o, name);
            if (x == null || x is Enum || x is bool) return false;
            try { v = Convert.ToSingle(x, CultureInfo.InvariantCulture); return true; } catch { return false; }
        }
        static bool TryB(object o, string name, out bool v)
        {
            v = false; var x = Get(o, name);
            if (x == null) return false;
            if (x is bool) { v = (bool)x; return true; }
            if (x is Enum) { var s = x.ToString(); v = s == "True" || s == "Other"; return true; } // AdvancedBool: True/False/Other
            return false;
        }
        static string TryS(object o, string name) { var x = Get(o, name); return x == null ? null : x.ToString(); }
        static void PutF(Obj j, object o, string name, string key = null) { float v; if (TryF(o, name, out v)) j.Add(key ?? name, v); }
        static void PutS(Obj j, object o, string name, string key = null) { var s = TryS(o, name); if (s != null) j.Add(key ?? name, s); }

        static float[] V3(object x) { if (x is Vector3) { var v = (Vector3)x; return new[] { v.x, v.y, v.z }; } return null; }
        static float[] Q4(object x) { if (x is Quaternion) { var q = (Quaternion)x; return new[] { q.x, q.y, q.z, q.w }; } return null; }

        // curva -> [[t,v],...] muestreada en 9 puntos (t = 0..1); null si no hay curva (o, con skipFlat, si es plana)
        static List<object> Curve(object c, bool skipFlat)
        {
            var ac = c as AnimationCurve;
            if (ac == null || ac.length == 0) return null;
            var res = new List<object>(); float mn = float.MaxValue, mx = float.MinValue;
            for (int i = 0; i <= 8; i++)
            {
                float t = i / 8f, v = ac.Evaluate(t);
                mn = Mathf.Min(mn, v); mx = Mathf.Max(mx, v);
                res.Add(new[] { t, v });
            }
            if (skipFlat && mx - mn < 1e-5f) return null;
            return res;
        }

        // ---------------- modelo ----------------
        class Obj : List<KeyValuePair<string, object>>
        {
            public void Add(string k, object v) { Add(new KeyValuePair<string, object>(k, v)); }
            public object Val(string k) { foreach (var kv in this) if (kv.Key == k) return kv.Value; return null; }
        }

        static string RelPath(Transform avatar, Transform t)
        {
            var parts = new List<string>();
            for (var x = t; x != null && x != avatar; x = x.parent) parts.Add(x.name);
            parts.Reverse();
            return string.Join("/", parts.ToArray());
        }

        static IEnumerable<Component> AllOfType(GameObject root, Type t)
        {
            if (t == null) return new Component[0];
            return root.GetComponentsInChildren(t, true).Where(c => c != null);
        }

        static bool Live(Component c)
        {
            if (!c || !c.gameObject.activeInHierarchy) return false;
            var b = c as Behaviour; return b == null || b.enabled;
        }

        // huesos de la cadena en orden raiz -> hojas (pre-orden), saltando los ignorados y sus subarboles
        static void Collect(Transform t, HashSet<Transform> ignore, List<string> names, bool isRoot)
        {
            if (!isRoot && ignore.Contains(t)) return;
            names.Add(t.name);
            for (int i = 0; i < t.childCount; i++) Collect(t.GetChild(i), ignore, names, false);
        }

        static Transform TfOf(object o) { var c = o as Component; return c ? c.transform : null; }

        static string Build(GameObject avatar, string outfit)
        {
            var log = new StringBuilder();
            var colIds = new Dictionary<Component, string>();
            var colUsed = new HashSet<string>();
            var colliders = new List<object>();
            var chains = new List<object>();

            // --- colliders (todos los del avatar; los referenciados desde fuera se anaden al vuelo) ---
            string ColId(Component c)
            {
                string id;
                if (colIds.TryGetValue(c, out id)) return id;
                var j = new Obj();
                var rt = TfOf(Get(c, "rootTransform")) ?? c.transform;
                var shape = (TryS(c, "shapeType") ?? "Sphere").ToLowerInvariant();
                int n = 0; string baseId = rt.name + "#" + shape;
                id = baseId; while (!colUsed.Add(id)) id = baseId + (++n);
                colIds[c] = id;
                float f; bool b;
                j.Add("id", id);
                j.Add("bone", rt.name);
                j.Add("shape", shape);
                j.Add("radius", TryF(c, "radius", out f) ? f : 0f);
                j.Add("height", TryF(c, "height", out f) ? f : 0f);
                j.Add("position", V3(Get(c, "position")) ?? new float[] { 0, 0, 0 });
                j.Add("rotation", Q4(Get(c, "rotation")) ?? new float[] { 0, 0, 0, 1 });
                j.Add("insideBounds", TryB(c, "insideBounds", out b) && b);
                j.Add("bonesAsSpheres", TryB(c, "bonesAsSpheres", out b) && b);
                j.Add("bonePath", RelPath(avatar.transform, rt));
                colliders.Add(j);
                return id;
            }
            foreach (var c in AllOfType(avatar, FindType("VRC.SDK3.Dynamics.PhysBone.Components.VRCPhysBoneCollider")))
                if (Live(c)) ColId(c);

            // --- PhysBones ---
            var pbType = FindType("VRC.SDK3.Dynamics.PhysBone.Components.VRCPhysBone");
            if (pbType == null) log.AppendLine("AVISO: tipo VRCPhysBone no encontrado (SDK de VRChat no cargado en este proyecto).");
            int skipped = 0;
            foreach (var pb in AllOfType(avatar, pbType))
            {
                if (!Live(pb)) { skipped++; continue; }
                var root = TfOf(Get(pb, "rootTransform")) ?? pb.transform;
                var ignore = new HashSet<Transform>();
                var ignNames = new List<string>();
                var ign = Get(pb, "ignoreTransforms") as IEnumerable;
                if (ign != null) foreach (var o in ign) { var t = TfOf(o); if (t) { ignore.Add(t); ignNames.Add(t.name); } }
                var bones = new List<string>(); Collect(root, ignore, bones, true);

                var j = new Obj();
                j.Add("name", pb.gameObject.name);
                j.Add("root", root.name);
                j.Add("path", RelPath(avatar.transform, root));
                j.Add("ignore", ignNames);
                var ep = V3(Get(pb, "endpointPosition"));
                j.Add("endpoint", ep != null && (ep[0] != 0 || ep[1] != 0 || ep[2] != 0) ? ep : null);
                j.Add("multiChild", TryS(pb, "multiChildType") ?? "Ignore");
                var ver = TryS(pb, "version"); // Version_1_0 / Version_1_1
                if (ver != null) j.Add("version", ver.Replace("Version_", "").Replace('_', '.'));
                PutS(j, pb, "integrationType", "integration");
                PutF(j, pb, "pull"); PutF(j, pb, "spring"); PutF(j, pb, "stiffness"); PutF(j, pb, "gravity"); PutF(j, pb, "gravityFalloff");
                PutF(j, pb, "immobile"); PutS(j, pb, "immobileType");
                bool ac; if (TryB(pb, "allowCollision", out ac)) j.Add("allowCollision", ac);
                PutF(j, pb, "radius");
                j.Add("radiusCurve", Curve(Get(pb, "radiusCurve"), false));
                PutS(j, pb, "limitType");
                PutF(j, pb, "maxAngleX"); PutF(j, pb, "maxAngleZ");
                var lr = V3(Get(pb, "limitRotation")); if (lr != null) j.Add("limitRotation", lr);
                PutF(j, pb, "stretchMotion", "stretch");
                PutF(j, pb, "maxStretch");
                // curvas opcionales (1.1): solo si no son planas
                foreach (var cn in new[] { "pullCurve", "springCurve", "stiffnessCurve", "gravityCurve", "immobileCurve", "maxAngleXCurve", "maxAngleZCurve", "maxStretchCurve" })
                { var cv = Curve(Get(pb, cn), true); if (cv != null) j.Add(cn, cv); }
                var ids = new List<string>();
                var cols = Get(pb, "colliders") as IEnumerable;
                if (cols != null) foreach (var o in cols) { var c = o as Component; if (c) { var id = ColId(c); if (!ids.Contains(id)) ids.Add(id); } }
                j.Add("colliders", ids);
                j.Add("bones", bones);
                chains.Add(j);
            }

            // --- DynamicBone (si existe): mapeo aproximado a los mismos campos ---
            foreach (var db in AllOfType(avatar, FindType("DynamicBone")))
            {
                if (!Live(db)) { skipped++; continue; }
                var root = TfOf(Get(db, "m_Root")) ?? db.transform;
                var ignore = new HashSet<Transform>(); var ignNames = new List<string>();
                var ex = Get(db, "m_Exclusions") as IEnumerable;
                if (ex != null) foreach (var o in ex) { var t = TfOf(o); if (t) { ignore.Add(t); ignNames.Add(t.name); } }
                var bones = new List<string>(); Collect(root, ignore, bones, true);
                var j = new Obj();
                float f;
                j.Add("name", db.gameObject.name); j.Add("root", root.name); j.Add("path", RelPath(avatar.transform, root));
                j.Add("source", "DynamicBone");
                j.Add("ignore", ignNames);
                var eo = V3(Get(db, "m_EndOffset"));
                j.Add("endpoint", eo != null && (eo[0] != 0 || eo[1] != 0 || eo[2] != 0) ? eo : null);
                j.Add("multiChild", "Ignore");
                j.Add("pull", TryF(db, "m_Elasticity", out f) ? f : 0f);
                j.Add("spring", TryF(db, "m_Damping", out f) ? 1f - f : 0.2f); // damping alto = poco momentum
                j.Add("stiffness", TryF(db, "m_Stiffness", out f) ? f : 0f);
                var g = V3(Get(db, "m_Gravity")); j.Add("gravity", g != null ? -g[1] : 0f);
                j.Add("gravityFalloff", 0f);
                j.Add("immobile", TryF(db, "m_Inert", out f) ? f : 0f);
                j.Add("immobileType", "AllMotion");
                j.Add("allowCollision", true);
                j.Add("radius", TryF(db, "m_Radius", out f) ? f : 0f);
                j.Add("radiusCurve", Curve(Get(db, "m_RadiusDistrib"), false));
                j.Add("limitType", "None"); j.Add("maxAngleX", 0f); j.Add("maxAngleZ", 0f);
                j.Add("stretch", 0f); j.Add("maxStretch", 0f);
                var cols = Get(db, "m_Colliders") as IEnumerable; // DynamicBoneCollider: otro modelo, no se exportan
                int ndc = 0; if (cols != null) foreach (var o in cols) if (o != null) ndc++;
                if (ndc > 0) log.AppendLine("AVISO: DynamicBone '" + db.name + "' tiene " + ndc + " DynamicBoneCollider (no exportados).");
                j.Add("colliders", new List<string>());
                j.Add("bones", bones);
                chains.Add(j);
            }

            // --- VRChat constraints (Rotation / Parent / Position): the glTF export strips them, so the sleeves / skirt / ribbon bones they drive stayed at rest
            // while the body moved. They go in the same file as "constraints"; app/(site)/mascot/constraints.ts re-applies them every frame. ---
            var constraints = new List<object>();
            foreach (var kind in new[] { "Rotation", "Parent", "Position" })
            {
                var ct = FindType("VRC.SDK3.Dynamics.Constraint.Components.VRC" + kind + "Constraint");
                if (ct == null) { log.AppendLine("AVISO: tipo VRC" + kind + "Constraint no encontrado."); continue; }
                foreach (var c in AllOfType(avatar, ct))
                {
                    if (!Live(c)) continue;
                    float f; bool b;
                    var tgt = TfOf(Get(c, "TargetTransform")) ?? c.transform;
                    var j = new Obj();
                    j.Add("type", kind.ToLowerInvariant());
                    j.Add("target", tgt.name);
                    j.Add("targetPath", RelPath(avatar.transform, tgt));
                    j.Add("weight", TryF(c, "GlobalWeight", out f) ? f : 1f);
                    j.Add("local", TryB(c, "SolveInLocalSpace", out b) && b);
                    j.Add("freezeWorld", TryB(c, "FreezeToWorld", out b) && b);
                    j.Add("rotationAxes", new float[] { TryB(c, "AffectsRotationX", out b) && !b ? 0f : 1f, TryB(c, "AffectsRotationY", out b) && !b ? 0f : 1f, TryB(c, "AffectsRotationZ", out b) && !b ? 0f : 1f });
                    j.Add("positionAxes", new float[] { TryB(c, "AffectsPositionX", out b) && !b ? 0f : 1f, TryB(c, "AffectsPositionY", out b) && !b ? 0f : 1f, TryB(c, "AffectsPositionZ", out b) && !b ? 0f : 1f });
                    j.Add("rotationAtRest", V3(Get(c, "RotationAtRest")));
                    j.Add("rotationOffset", V3(Get(c, "RotationOffset")));
                    j.Add("positionAtRest", V3(Get(c, "PositionAtRest")));
                    j.Add("positionOffset", V3(Get(c, "PositionOffset")));
                    var srcs = new List<object>();
                    var sl = Get(c, "Sources");
                    var en = sl as IEnumerable;
                    if (en == null && sl != null) // VRCConstraintSourceKeyableList: Count + indexer
                    {
                        var lst = new List<object>();
                        var cnt = Get(sl, "Count");
                        var idx = sl.GetType().GetProperty("Item");
                        if (cnt is int && idx != null) for (int i = 0; i < (int)cnt; i++) lst.Add(idx.GetValue(sl, new object[] { i }));
                        en = lst;
                    }
                    if (en != null)
                        foreach (var so in en)
                        {
                            if (so == null) continue;
                            var st = TfOf(Get(so, "SourceTransform"));
                            if (!st) continue;
                            var sj = new Obj();
                            sj.Add("name", st.name);
                            sj.Add("path", RelPath(avatar.transform, st));
                            sj.Add("weight", TryF(so, "Weight", out f) ? f : 1f);
                            sj.Add("positionOffset", V3(Get(so, "ParentPositionOffset")));
                            sj.Add("rotationOffset", V3(Get(so, "ParentRotationOffset")));
                            srcs.Add(sj);
                        }
                    j.Add("sources", srcs);
                    if (srcs.Count > 0) constraints.Add(j);
                }
            }

            // the NDMF bake may already have turned them into Unity's own constraints (ConstraintConverterPass): same data, other names
            foreach (var kind in new[] { "Rotation", "Parent", "Position" })
            {
                var ut = FindType("UnityEngine.Animations." + kind + "Constraint");
                if (ut == null) continue;
                foreach (var c in AllOfType(avatar, ut))
                {
                    if (!Live(c)) continue;
                    float f;
                    var j = new Obj();
                    var tgt = c.transform;
                    j.Add("type", kind.ToLowerInvariant());
                    j.Add("target", tgt.name);
                    j.Add("targetPath", RelPath(avatar.transform, tgt));
                    j.Add("weight", TryF(c, "weight", out f) ? f : 1f);
                    j.Add("local", false); j.Add("freezeWorld", false);
                    j.Add("rotationAxes", new float[] { 1, 1, 1 }); j.Add("positionAxes", new float[] { 1, 1, 1 });
                    j.Add("rotationAtRest", V3(Get(c, "rotationAtRest"))); j.Add("rotationOffset", V3(Get(c, "rotationOffset")));
                    j.Add("positionAtRest", V3(Get(c, "translationAtRest") ?? Get(c, "positionAtRest"))); j.Add("positionOffset", V3(Get(c, "translationOffset") ?? Get(c, "positionOffset")));
                    var srcs = new List<object>();
                    var cnt = Get(c, "sourceCount"); var gs = c.GetType().GetMethod("GetSource");
                    if (cnt is int && gs != null)
                        for (int i = 0; i < (int)cnt; i++)
                        {
                            var so = gs.Invoke(c, new object[] { i });
                            var st = TfOf(Get(so, "sourceTransform")); if (!st) continue;
                            var sj = new Obj();
                            sj.Add("name", st.name); sj.Add("path", RelPath(avatar.transform, st));
                            sj.Add("weight", TryF(so, "weight", out f) ? f : 1f);
                            var po = c.GetType().GetMethod("GetTranslationOffset") ?? c.GetType().GetMethod("GetPositionOffset");
                            var ro = c.GetType().GetMethod("GetRotationOffset");
                            sj.Add("positionOffset", po != null ? V3(po.Invoke(c, new object[] { i })) : null);
                            sj.Add("rotationOffset", ro != null ? V3(ro.Invoke(c, new object[] { i })) : null);
                            srcs.Add(sj);
                        }
                    j.Add("sources", srcs);
                    if (srcs.Count > 0) constraints.Add(j);
                }
            }

            var top = new Obj();
            top.Add("version", 1);
            top.Add("units", "meters");
            top.Add("outfit", outfit);
            top.Add("chains", chains);
            top.Add("colliders", colliders);
            top.Add("constraints", constraints);

            int nb = 0;
            var lines = new List<string>();
            foreach (Obj ch in chains)
            {
                int cnt = ((List<string>)ch.Val("bones")).Count; nb += cnt;
                lines.Add("  - " + ch.Val("name") + "  root=" + ch.Val("root") + "  huesos=" + cnt);
            }
            Debug.Log("PhysBoneExport RESUMEN: avatar=" + avatar.name + " outfit=" + outfit + " cadenas=" + chains.Count + " huesos=" + nb + " colliders=" + colliders.Count + " omitidos(inactivos)=" + skipped + "\n" +
                      string.Join("\n", lines.ToArray()) + (log.Length > 0 ? "\n" + log : ""));
            var sb = new StringBuilder(); Ser(sb, top, 0); sb.Append('\n');
            return sb.ToString();
        }

        // ---------------- JSON ----------------
        static string Esc(string s)
        {
            var sb = new StringBuilder("\"");
            foreach (var ch in s)
            {
                switch (ch)
                {
                    case '"': sb.Append("\\\""); break;
                    case '\\': sb.Append("\\\\"); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\t': sb.Append("\\t"); break;
                    default: if (ch < 0x20) sb.Append("\\u" + ((int)ch).ToString("x4")); else sb.Append(ch); break;
                }
            }
            return sb.Append('"').ToString();
        }
        static string Num(double v)
        {
            if (double.IsNaN(v) || double.IsInfinity(v)) return "0";
            return v.ToString("R", CultureInfo.InvariantCulture);
        }

        static void Ser(StringBuilder sb, object o, int ind)
        {
            if (o == null) { sb.Append("null"); return; }
            if (o is string) { sb.Append(Esc((string)o)); return; }
            if (o is bool) { sb.Append((bool)o ? "true" : "false"); return; }
            if (o is int) { sb.Append(((int)o).ToString(CultureInfo.InvariantCulture)); return; }
            if (o is float) { sb.Append(Num((float)o)); return; }
            if (o is double) { sb.Append(Num((double)o)); return; }
            string pad = new string(' ', (ind + 1) * 2);
            var obj = o as Obj;
            if (obj != null)
            {
                sb.Append("{\n");
                for (int i = 0; i < obj.Count; i++)
                {
                    sb.Append(pad).Append(Esc(obj[i].Key)).Append(": "); Ser(sb, obj[i].Value, ind + 1);
                    sb.Append(i < obj.Count - 1 ? ",\n" : "\n");
                }
                sb.Append(new string(' ', ind * 2)).Append('}');
                return;
            }
            var en = o as IEnumerable;
            if (en != null)
            {
                var items = en.Cast<object>().ToList();
                if (!items.Any(x => x is Obj))
                {
                    sb.Append('[');
                    for (int i = 0; i < items.Count; i++) { if (i > 0) sb.Append(", "); Ser(sb, items[i], ind + 1); }
                    sb.Append(']');
                    return;
                }
                sb.Append("[\n");
                for (int i = 0; i < items.Count; i++) { sb.Append(pad); Ser(sb, items[i], ind + 1); sb.Append(i < items.Count - 1 ? ",\n" : "\n"); }
                sb.Append(new string(' ', ind * 2)).Append(']');
                return;
            }
            sb.Append(Esc(o.ToString()));
        }
    }
}
#endif
