import { useNavigate } from "react-router-dom";
import professorImage from "../assets/profesor.png";
import { useAuth } from "../context/authContext";

function getProfessorSubjects(professor) {
  const materias = professor.materias?.length
    ? professor.materias
    : (professor.clases || []);

  return materias
    .map((item) => (
      item.materia?.nombreMateria
      || item.nombreMateria
      || item.materia?.nombre
      || item.materia?.nombre_materia
      || item.nombre
      || item.nombre_materia
    ))
    .filter(Boolean)
    .filter((subject, index, subjects) => subjects.indexOf(subject) === index)
    .join(", ");
}

function getProfessorPrice(professor) {
  return professor.tarifa ?? professor.tarifa_hora;
}

function getProfessorName(professor) {
  return professor.usuario?.nombre || professor.nombre || professor.usuario?.email || "Profesor";
}

function getAvatarUrl(professor) {
  return professor.usuario?.perfil?.avatarURL
    || professor.perfil?.avatarURL
    || professor.avatarURL
    || null;
}

export default function ProfessorCard({ professor, onClose }) {
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const avatarUrl = getAvatarUrl(professor);

  return (
    <article
      className="profile-modal professor-profile-preview map-professor-popup"
      role="dialog"
      aria-labelledby="professor-card-title"
    >
        <button className="modal-close" type="button" onClick={onClose} aria-label="Cerrar">
          ×
        </button>
        <div className="profile-preview-top">
          {avatarUrl ? (
            <div
              className="modal-avatar modal-avatar--photo"
              role="img"
              aria-label={getProfessorName(professor)}
              style={{
                backgroundColor: "transparent",
                backgroundImage: `url("${encodeURI(avatarUrl)}")`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                backgroundRepeat: "no-repeat",
                padding: 0,
                border: "none",
                outline: "none",
                boxShadow: "none",
                overflow: "hidden",
                borderRadius: "50%",
              }}
            />
          ) : (
            <div className="modal-avatar">
              <img src={professorImage} alt="" />
            </div>
          )}
          <div>
            <h2 id="professor-card-title">{getProfessorName(professor)}</h2>
            <button
              className="professor-profile-button"
              type="button"
              disabled={!professor.id_profesor}
              onClick={() => navigate(`/profesores/${professor.id_profesor}`)}
            >
              Ver perfil
            </button>
          </div>
        </div>
        <div className="profile-preview-details">
          <div>
            <strong>Materias: {getProfessorSubjects(professor) || "No informadas"}</strong>
          </div>
          <div>
            <strong>
              Precio: {getProfessorPrice(professor) != null
                ? `$${getProfessorPrice(professor)} / hora`
                : "No informado"}
            </strong>
          </div>
          <div>
            <strong>
              Distancia: {professor.distancia != null
                ? `${Number(professor.distancia).toFixed(1)} km desde tu ubicación`
                : "No disponible"}
            </strong>
          </div>
        </div>
        <p>{professor.descripcion || professor.usuario?.perfil?.biografia || "Este profesor todavia no agregó una descripcion."}</p>
        {usuario?.rol === "alumno" && professor.id_profesor && (
          <button
            className="professor-reserve-button"
            type="button"
            onClick={() => navigate(`/profesores/${professor.id_profesor}/reservar`)}
          >
            Reservar clase
          </button>
        )}
    </article>
  );
}
