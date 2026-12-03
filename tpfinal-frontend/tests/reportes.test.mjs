import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "vite";

test("el cliente usa la API configurada y comunica errores al enviar reportes", async (t) => {
  const servidor = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  t.after(() => servidor.close());
  const { reportarProfesor } = await servidor.ssrLoadModule("/src/services/api.js");
  const fetchOriginal = globalThis.fetch;
  const storageOriginal = globalThis.localStorage;
  t.after(() => { globalThis.fetch = fetchOriginal; globalThis.localStorage = storageOriginal; });
  globalThis.localStorage = { getItem: () => "token-de-prueba", removeItem: () => {} };
  const entrada = { id_usuario_reportado: "profesor", motivo: "Otro motivo" };
  globalThis.fetch = async (url, opciones) => {
    assert.equal(url, "/api/reportes");
    assert.deepEqual(JSON.parse(opciones.body), entrada);
    assert.equal(opciones.headers.Authorization, "Bearer token-de-prueba");
    return new Response(JSON.stringify({ nuevoReporte: { id_reporte: "reporte" } }), { status: 201 });
  };
  assert.equal((await reportarProfesor(entrada)).nuevoReporte.id_reporte, "reporte");
  globalThis.fetch = async () => new Response(JSON.stringify({ message: "Se necesita una reserva confirmada." }), { status: 403 });
  await assert.rejects(reportarProfesor(entrada), /reserva confirmada/);
  globalThis.fetch = async () => new Response("", { status: 200 });
  await assert.rejects(reportarProfesor(entrada), /No se pudo confirmar/);
});
