// node .vgtools/undraco.cjs in.glb out.glb — decode the shipped Draco GLB to plain glTF buffers, so Blender
// (whose bundled Draco library is absent here) can import exactly what the browser loads.
const req = require("module").createRequire("/opt/agentplace/agent/agent-dev-server/node_modules/.vgcache/gt/package.json");
const { NodeIO } = req("@gltf-transform/core");
const { ALL_EXTENSIONS } = req("@gltf-transform/extensions");
const draco3d = req("draco3dgltf");
(async () => {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "draco3d.decoder": await draco3d.createDecoderModule() });
  const doc = await io.read(process.argv[2]);
  for (const ext of doc.getRoot().listExtensionsUsed()) if (ext.extensionName === "KHR_draco_mesh_compression") ext.dispose();
  await io.write(process.argv[3], doc);
  console.log("decoded", process.argv[3]);
})();
