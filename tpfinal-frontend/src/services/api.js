const API_URL = import.meta.env.DEV
  ? "/api"
  : import.meta.env.VITE_API_URL;
 
async function readResponse(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    if (response.status === 401) {
      throw new Error("Tu sesion expiró o no es valida. Volve a iniciar sesion.");
    }
    throw new Error(`El servidor devolvió una respuesta invalida (${response.status})`);
  }
}
 
async function request(path, options = {}) {
  const token = localStorage.getItem("token");
  // Con FormData (subida de archivos) el navegador pone solo el Content-Type correcto.
  const esFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(esFormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: ["Bearer", token].join(" ") } : {}),
      ...options.headers,
    },
    credentials: "include",
  });
 
  if (res.status === 401) {
    localStorage.removeItem("token");
    localStorage.removeItem("refreshToken");
  }
  const data = await readResponse(res);
  if (!res.ok) {
    throw new Error(data.message || data.error || "Ocurrió un error en el servidor.");
  }
 
  return data;
}
 
export async function login(email, password) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ email, password }),
  });
 
  const data = await readResponse(res);
  if (!res.ok) throw new Error(data.message);
  return data;
}
 
export async function register(email, password, nombre, rol, direccion, ubicacion = {}) {
  const res = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      nombre,
      rol,
      direccion,
      pais: ubicacion.pais,
      provincia: ubicacion.provincia,
      ciudad: ubicacion.ciudad,
    }),
  });
 
  const data = await readResponse(res);
  if (!res.ok) throw new Error(data.message);
  return data;
}
 
export async function obtenerPerfil() {
  return request("/perfil");
}

export async function obtenerUsuarios(filtros = {}) {
  const query = new URLSearchParams();
  if (filtros.busqueda) {
    query.set("busqueda", filtros.busqueda);
  }
  if (filtros.rol) {
    query.set("rol", filtros.rol);
  }
  query.set("pagina", String(filtros.pagina ?? 1));
  query.set("limite", String(filtros.limite ?? 10));

  return request(`/admin/usuarios?${query}`);
}

export async function obtenerClasesAdmin() {
  return request("/admin/clases");
}

export async function cambiarEstadoBloqueoProfesor(idUsuario, bloqueado) {
  return request(`/admin/usuarios/${encodeURIComponent(idUsuario)}/bloqueo`, {
    method: "PATCH",
    body: JSON.stringify({ bloqueado }),
  });
}

export async function obtenerEstadisticasAdmin() {
  return request("/admin/estadisticas");
}

export async function obtenerEstadisticas() {
  return request("/perfil/estadisticas");
}

export async function obtenerLogros() {
  return request("/logros");
}

export async function obtenerClasesBiblioteca() {
  return request("/biblioteca/clases");
}

export async function obtenerMaterialesBiblioteca() {
  return request("/biblioteca/materiales");
}

export async function obtenerPdfClasesBiblioteca() {
  return request("/biblioteca/materiales/pdf-clases");
}

export async function obtenerMaterialesProfesorBiblioteca() {
  return request("/biblioteca/materiales/profesor");
}

export async function subirMaterialBiblioteca(idClase, destinatarios, idAlumno, archivo) {
  const datos = new FormData();
  datos.append("id_clase", idClase);
  datos.append("destinatarios", destinatarios);
  if (idAlumno) datos.append("id_alumno", idAlumno);
  datos.append("nombre_archivo", archivo.name);
  datos.append("archivo", archivo);
  return request("/biblioteca/materiales", { method: "POST", body: datos });
}

export async function reemplazarMaterialBiblioteca(idMaterial, archivo) {
  const datos = new FormData();
  datos.append("nombre_archivo", archivo.name);
  datos.append("archivo", archivo);
  return request(`/biblioteca/materiales/${encodeURIComponent(idMaterial)}`, { method: "PUT", body: datos });
}

export async function eliminarMaterialBiblioteca(idMaterial) {
  return request(`/biblioteca/materiales/${encodeURIComponent(idMaterial)}`, { method: "DELETE" });
}

export async function obtenerVistaTextoBiblioteca(idMaterial) {
  return request(`/biblioteca/materiales/${encodeURIComponent(idMaterial)}/vista`);
}

export async function obtenerArchivoBiblioteca(material, vista = false) {
  const token = localStorage.getItem("token");
  const respuesta = await fetch(`${API_URL}/biblioteca/materiales/${encodeURIComponent(material.id_material)}/archivo${vista ? "?vista=1" : ""}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: "include",
  });
  if (!respuesta.ok) {
    if (respuesta.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("refreshToken");
    }
    const datos = await readResponse(respuesta);
    throw new Error(datos.message || datos.error || `No se pudo descargar el material (HTTP ${respuesta.status}).`);
  }
  return respuesta.blob();
}

export async function descargarMaterialBiblioteca(material) {
  const url = URL.createObjectURL(await obtenerArchivoBiblioteca(material));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = material.titulo;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
 
export async function buscarProfesores(latitud, longitud, radio = 100, filtros = {}) {
  const query = new URLSearchParams({
    latitud: String(latitud),
    longitud: String(longitud),
    radio: String(radio),
  });
  if (filtros.idMateria) query.set("id_materia", filtros.idMateria);
  if (filtros.idArea) query.set("id_area", filtros.idArea);
  return request(`/profesores/buscar?${query}`);
}
 
export async function buscarClases(consulta, latitud, longitud, radio = 100) {
  return request("/clases/buscar", {
    method: "POST",
    body: JSON.stringify({
      consulta,
      latitud,
      longitud,
      radio,
    }),
  });
}
 
export async function obtenerMaterias(idArea) {
  const query = idArea ? `?id_area=${encodeURIComponent(idArea)}` : "";
  return request(`/materias${query}`);
}
 
export async function obtenerAreas() {
  return request("/areas");
}
 
export async function crearArea(nombreArea) {
  return request("/areas", {
    method: "POST",
    body: JSON.stringify({ nombreArea }),
  });
}
 
export async function crearMateria(nombreMateria, idArea) {
  return request("/materias", {
    method: "POST",
    body: JSON.stringify({
      nombreMateria,
      id_area_conocimiento: idArea,
    }),
  });
}
 
export async function crearClase(datos) {
  return request("/clases/crear", {
    method: "POST",
    body: JSON.stringify(datos),
  });
}
 
// Sube el PDF de una clase (solo el profesor dueño de la clase).
export async function subirMaterialClase(idClase, archivo) {
  const formData = new FormData();
  formData.append("pdf", archivo);
  return request(`/clases/${idClase}/material`, {
    method: "POST",
    body: formData,
  });
}

export async function subirMaterialInicialClase(idClase, archivo) {
  const formData = new FormData();
  formData.append("pdf", archivo);
  return request(`/clases/${encodeURIComponent(idClase)}/material-inicial`, {
    method: "POST",
    body: formData,
  });
}

export async function reemplazarMaterialClase(idClase, idMaterial, archivo) {
  const formData = new FormData();
  formData.append("pdf", archivo);
  return request(`/clases/${idClase}/material/${encodeURIComponent(idMaterial)}`, {
    method: "PATCH",
    body: formData,
  });
}

export async function eliminarMaterialClase(idClase, idMaterial) {
  return request(`/clases/${idClase}/material/${encodeURIComponent(idMaterial)}`, {
    method: "DELETE",
  });
}
 
// El profesor cambia el horario de una clase; el servidor avisa por mail a los alumnos inscriptos.
export async function cambiarHorarioClase(idClase, fechaHoraInicio, fechaHoraFin) {
  return request(`/clases/${idClase}/horario`, {
    method: "PATCH",
    body: JSON.stringify({
      fecha_hora_inicio: fechaHoraInicio,
      fecha_hora_fin: fechaHoraFin,
    }),
  });
}
 
export async function obtenerPerfilProfesor(idProfesor) {
  return request(`/profesores/${idProfesor}`);
}

export async function crearResenaProfesor(idProfesor, datos) {
  return request(`/profesores/${idProfesor}/resenas`, {
    method: "POST",
    body: JSON.stringify(datos),
  });
}

export async function actualizarResenaProfesor(idProfesor, datos) {
  return request(`/profesores/${idProfesor}/resenas`, {
    method: "PATCH",
    body: JSON.stringify(datos),
  });
}

export async function actualizarPerfil(datos) {
  return request("/perfil", {
    method: "PATCH",
    body: JSON.stringify(datos),
  });
}

export async function subirAvatar(archivo) {
  const formData = new FormData();
  formData.append("avatar", archivo);
  return request("/perfil/avatar", {
    method: "POST",
    body: formData,
  });
}

export async function obtenerNotificaciones() {
  return request("/notificaciones");
}

export async function marcarNotificacionLeida(idNotificacion) {
  return request(`/notificaciones/${encodeURIComponent(idNotificacion)}/leida`, {
    method: "PATCH",
  });
}
 
export async function geocodificarDireccion(direccion) {
  const params = new URLSearchParams({
    q: direccion,
    format: "jsonv2",
    limit: "1",
    "accept-language": "es",
  });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
  if (!response.ok) {
    throw new Error("No se pudo buscar esa direccion");
  }
  const results = await response.json();
  if (!results.length) {
    throw new Error("No encontramos esa direccion. Proba con ciudad y provincia.");
  }
  return {
    latitud: Number(results[0].lat),
    longitud: Number(results[0].lon),
    nombre: results[0].display_name,
  };
}
 
export async function obtenerHorariosProfesor(idProfesor, desde, hasta) {
  const query = new URLSearchParams({ desde, hasta });
  return request(`/profesores/${idProfesor}/horarios?${query}`);
}

export async function obtenerMateriasProfesor() {
  return request("/profesores/materias");
}

export async function asociarMateriaProfesor(idMateria) {
  return request("/profesores/materias", {
    method: "POST",
    body: JSON.stringify({ id_materia: idMateria }),
  });
}

export async function desasociarMateriaProfesor(idMateria) {
  return request(`/profesores/materias/${encodeURIComponent(idMateria)}`, {
    method: "DELETE",
  });
}

export async function crearInscripcion(datos) {
  return request("/inscripciones", {
    method: "POST",
    body: JSON.stringify(datos),
  });
}
 
export async function obtenerMisInscripciones(historial = false) {
  return request(`/inscripciones/mias?historial=${historial}`);
}

export async function crearReclamo(datos) {
  return request("/reclamos", {
    method: "POST",
    body: JSON.stringify(datos),
  });
}

export async function obtenerMisReclamos() {
  return request("/reclamos/mios");
}

export async function obtenerReclamosAdmin() {
  return request("/reclamos/admin");
}

export async function actualizarEstadoReclamo(idReclamo, estado) {
  return request(`/reclamos/${encodeURIComponent(idReclamo)}/estado`, {
    method: "PATCH",
    body: JSON.stringify({ estado }),
  });
}
 
export async function obtenerInscripcion(idInscripcion) {
  return request(`/inscripciones/${idInscripcion}`);
}
 
export async function pagarInscripcion(idInscripcion) {
  return request(`/inscripciones/${idInscripcion}/pago`, {
    method: "POST",
    body: JSON.stringify({ plataforma: "web" }),
  });
}
 
export async function obtenerClasesProgramadas(historial = false) {
  return request(`/clases/programadas?historial=${historial}`);
}

export async function obtenerActividadAlumnoDeClase(idClase) {
  return request(`/actividad-alumno/clases/${encodeURIComponent(idClase)}`);
}

export async function obtenerTareasClase(idClase) {
  return request(`/tareas/clase/${encodeURIComponent(idClase)}`);
}

export async function obtenerMisTareas() {
  return request("/tareas/misTareas");
}

export async function crearTarea(datos) {
  return request("/tareas", { method: "POST", body: JSON.stringify(datos) });
}

export async function subirArchivoTarea(idTarea, archivo, tipo) {
  const datos = new FormData();
  datos.append("archivo", archivo);
  return request(`/tareas/${encodeURIComponent(idTarea)}/${tipo}`, { method: "POST", body: datos });
}

export async function quitarArchivoEntrega(idTarea, idArchivo) {
  return request(`/tareas/${encodeURIComponent(idTarea)}/archivos/${encodeURIComponent(idArchivo)}`, { method: "DELETE" });
}

export async function entregarTarea(idTarea, entregaTexto) {
  return request(`/tareas/${encodeURIComponent(idTarea)}/entregar`, {
    method: "POST",
    body: JSON.stringify({ entregaTexto }),
  });
}

export async function calificarTarea(idTarea, idAlumno, nota, comentario) {
  return request(`/tareas/${encodeURIComponent(idTarea)}/alumnos/${encodeURIComponent(idAlumno)}/nota`, {
    method: "POST",
    body: JSON.stringify({ nota, comentario }),
  });
}

export async function crearRegistroActividadAlumno(datos) {
  return request("/actividad-alumno", {
    method: "POST",
    body: JSON.stringify(datos),
  });
}

export async function actualizarRegistroActividadAlumno(idRegistro, datos) {
  return request(`/actividad-alumno/${encodeURIComponent(idRegistro)}`, {
    method: "PATCH",
    body: JSON.stringify(datos),
  });
}
 
export async function obtenerMiDisponibilidad() {
  return request("/disponibilidad");
}
 
export async function guardarMiDisponibilidad(franjas) {
  return request("/disponibilidad", {
    method: "PUT",
    body: JSON.stringify({ franjas }),
  });
}
 
export async function obtenerPagos() {
  return request("/pagos/mios");
}
 
export async function verificarPago(idPago) {
  return request("/pagos/verificar", {
    method: "POST",
    body: JSON.stringify({ payment_id: String(idPago) }),
  });
}

export async function subirChunkTranscripcion(idClase, audio) {
  const formData = new FormData();
  formData.append("audio", audio, "chunk.webm");
  return request(`/transcripcion/${idClase}/transcribir-chunk`, { method: "POST", body: formData });
}

export async function obtenerTranscripcion(idClase) {
  return request(`/transcripcion/${idClase}/transcripcion`);
}

export async function resumirTranscripcion(idClase) {
  return request(`/transcripcion/${idClase}/transcripcion/resumen`, { method: "POST" });
}

export async function cambiarVisibilidadTranscripcion(idClase, visible) {
  return request(`/transcripcion/${idClase}/transcripcion/visibilidad`, {
    method: "PATCH",
    body: JSON.stringify({ visible }),
  });
}

export async function obtenerHistorialMensajes(id_clase) {
  return request(`/clases/${id_clase}/mensajes`);
}
 
export async function obtenerSolicitudesTablon(pagina = 1) {
  return request(`/tablon/solicitudes?pagina=${pagina}`);
}

export async function obtenerMisSolicitudes() {
  return request("/tablon/solicitudes/mias");
}

export async function crearSolicitudTablon(datos) {
  return request("/tablon/solicitudes", { method: "POST", body: JSON.stringify(datos) });
}

export async function editarSolicitudTablon(idSolicitud, datos) {
  return request(`/tablon/solicitudes/${idSolicitud}`, { method: "PATCH", body: JSON.stringify(datos) });
}

export async function cerrarSolicitudTablon(idSolicitud) {
  return request(`/tablon/solicitudes/${idSolicitud}/cerrar`, { method: "PATCH" });
}

export async function eliminarSolicitudTablon(idSolicitud) {
  return request(`/tablon/solicitudes/${idSolicitud}`, { method: "DELETE" });
}

export async function crearOfertaTablon(idSolicitud, datos) {
  return request(`/tablon/solicitudes/${idSolicitud}/ofertas`, { method: "POST", body: datos });
}

export function rechazarOfertaTablon(idSolicitud, idOferta) {
  return request(`/tablon/solicitudes/${idSolicitud}/ofertas/${idOferta}/rechazar`, { method: "PATCH" });
}

export async function aceptarOfertaTablon(idSolicitud, idOferta) {
  return request(`/tablon/solicitudes/${idSolicitud}/ofertas/${idOferta}/aceptar`, { method: "PATCH" });
}

export async function obtenerReportesAdmin() {
  return request("/admin/reportes");
}

export async function reportarProfesor(entrada) {
  const resultado = await request("/reportes", {
    method: "POST",
    body: JSON.stringify(entrada),
  });
  if (!resultado.nuevoReporte?.id_reporte) {
    throw new Error("No se pudo confirmar el envío del reporte. Revisá su estado antes de volver a intentarlo.");
  }
  return resultado;
}

export async function actualizarEstadoReporte(idReporte, estado) {
  return request(`/admin/reportes/${encodeURIComponent(idReporte)}/estado`, {
    method: "PATCH",
    body: JSON.stringify({ estado }),
  });
}

export async function iniciarGrabacionClase(idClase) {
  return request(`/sala-videollamada/grabacion/iniciar/${encodeURIComponent(idClase)}`, {
    method: "POST",
  });
}

export async function detenerGrabacionClase(idClase) {
  return request(`/sala-videollamada/grabacion/detener/${encodeURIComponent(idClase)}`, {
    method: "POST",
  });
}

export async function obtenerEstadoGrabacionClase(idClase) {
  return request(
    `/sala-videollamada/grabacion/estado/${encodeURIComponent(idClase)}`
  );
}

export async function obtenerUrlGrabacionClase(idClase) {
  return request(
    `/sala-videollamada/grabacion/url/${encodeURIComponent(idClase)}`
  );
}
export function solicitarTareas(ruta, method = "GET", datos) {
  return request("/tareas" + ruta, {
    method,
    body: datos instanceof FormData ? datos : JSON.stringify(datos),
  });
}

export async function crearQuiz(datos) {
  return request("/quizzes", {
    method: "POST",
    body: JSON.stringify(datos),
  });
}

export async function obtenerQuizzesClase(idClase) {
  return request(`/quizzes/clase/${encodeURIComponent(idClase)}`);
}

export async function obtenerQuiz(idQuiz) {
  return request(`/quizzes/${encodeURIComponent(idQuiz)}`);
}

export async function cambiarEstadoQuiz(idQuiz, estado) {
  return request(`/quizzes/${encodeURIComponent(idQuiz)}/estado`, {
    method: "PATCH",
    body: JSON.stringify({ estado }),
  });
}

export async function obtenerResultadosQuiz(idQuiz) {
  return request(`/quizzes/${encodeURIComponent(idQuiz)}/resultados`);
}

export async function responderQuiz(idQuiz, respuestas) {
  return request(`/quizzes/${encodeURIComponent(idQuiz)}/intentos`, {
    method: "POST",
    body: JSON.stringify({ respuestas }),
  });
}

export async function obtenerMisIntentosQuiz(idQuiz) {
  return request(`/quizzes/${encodeURIComponent(idQuiz)}/mis-intentos`);
}

export async function obtenerDetalleIntentoQuiz(idIntento) {
  return request(`/quizzes/intentos/${encodeURIComponent(idIntento)}`);
}