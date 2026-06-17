import LegalShell, { LegalSection } from "@/components/legal/LegalShell";
import { LEGAL } from "@/lib/legal";

export default function PrivacyPage() {
  return (
    <LegalShell title="Política de Privacidad" updated={LEGAL.updated}>
      <p>
        En <strong>{LEGAL.brand}</strong> respetamos tu privacidad y la de las personas
        cuyos datos se gestionan a través de nuestra plataforma. Esta política explica qué
        datos tratamos, con qué finalidad y qué derechos te asisten, en cumplimiento de la
        <strong> Ley N.º 29733 — Ley de Protección de Datos Personales</strong> y su reglamento
        (Decreto Supremo N.º 003-2013-JUS) del {LEGAL.country}.
      </p>

      <LegalSection n={1} title="Quiénes somos y nuestro rol">
        <p>
          {LEGAL.operator} ({LEGAL.brand}) es un software de gestión para gimnasios prestado
          en la modalidad de servicio en línea (SaaS). Debes distinguir dos roles:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 marker:text-blue-400">
          <li>
            <strong>El gimnasio</strong> que contrata el servicio es el{" "}
            <strong>titular del banco de datos</strong> de sus socios: decide qué datos
            registra y para qué los usa.
          </li>
          <li>
            <strong>{LEGAL.brand}</strong> actúa como <strong>encargado del tratamiento</strong>:
            procesamos esos datos por cuenta y según las instrucciones del gimnasio,
            únicamente para hacer funcionar la plataforma.
          </li>
        </ul>
      </LegalSection>

      <LegalSection n={2} title="Qué datos tratamos">
        <p>Dependiendo de cómo uses el servicio, podemos tratar:</p>
        <ul className="list-disc pl-5 space-y-1.5 marker:text-blue-400">
          <li>
            <strong>Datos de la cuenta del gimnasio y su personal:</strong> nombre, apellido,
            correo electrónico, teléfono y contraseña (almacenada de forma cifrada).
          </li>
          <li>
            <strong>Datos de los socios registrados por el gimnasio:</strong> nombres,
            documento de identidad, contacto, membresías, pagos y registros de asistencia.
          </li>
          <li>
            <strong>Datos técnicos de uso:</strong> registros de acceso y actividad necesarios
            para la seguridad y el correcto funcionamiento del sistema.
          </li>
        </ul>
        <p>
          No solicitamos datos sensibles (salud, biometría, etc.). Te pedimos no cargar este
          tipo de información salvo que cuentes con base legal y consentimiento para ello.
        </p>
      </LegalSection>

      <LegalSection n={3} title="Para qué usamos los datos">
        <ul className="list-disc pl-5 space-y-1.5 marker:text-blue-400">
          <li>Prestar y mantener el servicio de gestión del gimnasio.</li>
          <li>Autenticar usuarios y proteger las cuentas.</li>
          <li>Enviar correos operativos (confirmación de alta, recuperación de contraseña).</li>
          <li>Dar soporte técnico y mejorar la plataforma.</li>
          <li>Cumplir obligaciones legales y atender requerimientos de autoridades competentes.</li>
        </ul>
        <p>
          No vendemos datos personales ni los usamos con fines publicitarios de terceros.
        </p>
      </LegalSection>

      <LegalSection n={4} title="Con quién compartimos datos">
        <p>
          Para operar, nos apoyamos en proveedores que actúan como sub-encargados bajo
          obligaciones de confidencialidad y seguridad:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 marker:text-blue-400">
          <li><strong>Render</strong> — alojamiento de la aplicación y la base de datos.</li>
          <li><strong>Brevo</strong> — envío de correos transaccionales.</li>
        </ul>
        <p>
          Algunos de estos servicios pueden almacenar información en servidores fuera del
          {" "}{LEGAL.country} (flujo transfronterizo), siempre con medidas de protección
          adecuadas. Fuera de estos casos, no cedemos datos a terceros, salvo mandato legal.
        </p>
      </LegalSection>

      <LegalSection n={5} title="Cuánto tiempo conservamos los datos">
        <p>
          Conservamos los datos mientras el gimnasio mantenga activa su cuenta. Si el gimnasio
          cancela el servicio o solicita la eliminación, sus datos y los de sus socios se
          eliminan de la plataforma, salvo aquello que debamos retener por obligación legal.
        </p>
      </LegalSection>

      <LegalSection n={6} title="Seguridad">
        <p>
          Aplicamos medidas técnicas y organizativas razonables: cifrado de contraseñas,
          conexiones seguras (HTTPS), aislamiento de los datos de cada gimnasio, control de
          acceso por roles y copias de respaldo de la base de datos. Ningún sistema es
          infalible, pero trabajamos para proteger la información que nos confías.
        </p>
      </LegalSection>

      <LegalSection n={7} title="Tus derechos (ARCO)">
        <p>
          Como titular de tus datos personales, puedes ejercer en cualquier momento tus
          derechos de <strong>Acceso, Rectificación, Cancelación y Oposición</strong>, así como
          revocar tu consentimiento. Si eres socio de un gimnasio, dirige tu solicitud
          primero al gimnasio (titular del banco de datos); también puedes escribirnos y la
          encauzaremos.
        </p>
        <p>
          Para ejercer estos derechos, escribe a{" "}
          <a href={`mailto:${LEGAL.contactEmail}`} className="text-blue-700 hover:text-blue-800 font-medium">
            {LEGAL.contactEmail}
          </a>
          . Atenderemos tu solicitud en los plazos que fija la normativa. También puedes
          presentar un reclamo ante la <strong>Autoridad Nacional de Protección de Datos
          Personales</strong> del Ministerio de Justicia.
        </p>
      </LegalSection>

      <LegalSection n={8} title="Cambios a esta política">
        <p>
          Podemos actualizar esta política para reflejar cambios en el servicio o en la
          normativa. Publicaremos la versión vigente en esta página con su fecha de
          actualización. Te recomendamos revisarla periódicamente.
        </p>
      </LegalSection>

      <LegalSection n={9} title="Contacto">
        <p>
          Para cualquier consulta sobre esta política o sobre el tratamiento de tus datos,
          escríbenos a{" "}
          <a href={`mailto:${LEGAL.contactEmail}`} className="text-blue-700 hover:text-blue-800 font-medium">
            {LEGAL.contactEmail}
          </a>.
        </p>
      </LegalSection>

      <p className="text-xs text-slate-400 border-t border-slate-200 pt-6">
        Este documento es una versión inicial de buena fe para el funcionamiento del servicio.
        No constituye asesoría legal; te recomendamos que un profesional lo revise y adapte a
        tu situación formal (razón social y RUC) antes de operar a gran escala.
      </p>
    </LegalShell>
  );
}
