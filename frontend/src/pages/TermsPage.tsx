import LegalShell, { LegalSection } from "@/components/legal/LegalShell";
import { LEGAL } from "@/lib/legal";

export default function TermsPage() {
  return (
    <LegalShell title="Términos del Servicio" updated={LEGAL.updated}>
      <p>
        Estos Términos regulan el uso de <strong>{LEGAL.brand}</strong>, una plataforma de
        gestión para gimnasios operada por {LEGAL.operator}. Al crear una cuenta o usar el
        servicio, aceptas estos Términos. Si no estás de acuerdo, no utilices la plataforma.
      </p>

      <LegalSection n={1} title="El servicio">
        <p>
          {LEGAL.brand} es un software en línea (SaaS) que permite a los gimnasios administrar
          socios, membresías, pagos, asistencias y reportes. Podemos mejorar, modificar o
          añadir funciones para mantener y evolucionar el servicio.
        </p>
      </LegalSection>

      <LegalSection n={2} title="Cuentas y acceso">
        <ul className="list-disc pl-5 space-y-1.5 marker:text-blue-400">
          <li>Debes proporcionar información veraz al registrarte.</li>
          <li>Eres responsable de mantener la confidencialidad de tu contraseña.</li>
          <li>Eres responsable de la actividad que ocurra bajo tu cuenta.</li>
          <li>Notifícanos de inmediato si detectas un uso no autorizado.</li>
        </ul>
      </LegalSection>

      <LegalSection n={3} title="Uso aceptable">
        <p>Al usar {LEGAL.brand}, te comprometes a no:</p>
        <ul className="list-disc pl-5 space-y-1.5 marker:text-blue-400">
          <li>Usar el servicio para fines ilícitos o no autorizados.</li>
          <li>Intentar vulnerar la seguridad, el aislamiento de datos o el acceso a otras cuentas.</li>
          <li>Cargar datos sobre los que no tengas derecho o consentimiento para tratar.</li>
          <li>Interferir con el funcionamiento normal de la plataforma.</li>
        </ul>
      </LegalSection>

      <LegalSection n={4} title="Tus datos y los de tus socios">
        <p>
          Los datos que registras siguen siendo tuyos (o de tus socios). El gimnasio es el
          <strong> responsable</strong> de obtener el consentimiento de sus socios y de usar sus
          datos conforme a la ley. {LEGAL.brand} los trata por tu cuenta para prestarte el
          servicio, según se detalla en la{" "}
          <a href="/privacidad" className="text-blue-700 hover:text-blue-800 font-medium">
            Política de Privacidad
          </a>.
        </p>
      </LegalSection>

      <LegalSection n={5} title="Pagos y suscripción">
        <p>
          El acceso al servicio puede estar sujeto al pago de una suscripción según el plan
          contratado. Las condiciones (precio, periodicidad y forma de pago) se acuerdan al
          momento de la contratación. La falta de pago puede suspender el acceso a la cuenta.
          Salvo acuerdo distinto, los montos pagados no son reembolsables por periodos ya usados.
        </p>
      </LegalSection>

      <LegalSection n={6} title="Disponibilidad del servicio">
        <p>
          Trabajamos para mantener el servicio disponible y respaldado, pero se ofrece
          "tal cual". Pueden producirse interrupciones por mantenimiento, fallas de proveedores
          externos o causas de fuerza mayor. Te recomendamos conservar tus propios respaldos de
          la información crítica.
        </p>
      </LegalSection>

      <LegalSection n={7} title="Limitación de responsabilidad">
        <p>
          En la medida permitida por la ley, {LEGAL.brand} no será responsable por daños
          indirectos, lucro cesante ni pérdida de datos derivada del uso o la imposibilidad de
          uso del servicio. Nuestra responsabilidad total se limita al monto pagado por el
          servicio en los últimos tres (3) meses.
        </p>
      </LegalSection>

      <LegalSection n={8} title="Cancelación">
        <p>
          Puedes dejar de usar el servicio cuando quieras. Podemos suspender o cancelar cuentas
          que incumplan estos Términos. Al cancelar, los datos asociados se eliminan conforme a
          la Política de Privacidad, salvo retención por obligación legal.
        </p>
      </LegalSection>

      <LegalSection n={9} title="Cambios en los Términos">
        <p>
          Podemos actualizar estos Términos. Publicaremos la versión vigente en esta página con
          su fecha. El uso continuado del servicio tras un cambio implica su aceptación.
        </p>
      </LegalSection>

      <LegalSection n={10} title="Ley aplicable y contacto">
        <p>
          Estos Términos se rigen por las leyes del {LEGAL.country}. Para cualquier consulta,
          escríbenos a{" "}
          <a href={`mailto:${LEGAL.contactEmail}`} className="text-blue-700 hover:text-blue-800 font-medium">
            {LEGAL.contactEmail}
          </a>.
        </p>
      </LegalSection>

      <p className="text-xs text-slate-400 border-t border-slate-200 pt-6">
        Este documento es una versión inicial de buena fe. No constituye asesoría legal; te
        recomendamos que un profesional lo revise y lo adapte a tu situación formal antes de
        operar a gran escala.
      </p>
    </LegalShell>
  );
}
