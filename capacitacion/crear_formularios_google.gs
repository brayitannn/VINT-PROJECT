/**
 * crear_formularios_google.gs — Crea los Google Forms de la capacitación VINT (TR-03 / TR-04).
 *
 * Uso: script.google.com → Nuevo proyecto → pegar este código → seleccionar la
 * función "crearFormularios" → Ejecutar → autorizar → ver los enlaces en
 * "Registro de ejecución".
 *
 * Crea:
 *   1. "VINT — Pre-test de capacitación": cuestionario de 5 preguntas (nivel 2 de Kirkpatrick).
 *   2. "VINT — Post-test y encuesta de satisfacción": las mismas 5 preguntas
 *      (nivel 2) + encuesta de 5 ítems de 1 a 5 y una pregunta abierta (nivel 1).
 *   3. Una hoja de cálculo con las respuestas de ambos formularios.
 *
 * Solo pide nombre y rol: ningún dato personal adicional (Ley 1581 de 2012).
 */

// El rol Administrador (incluye operador / soporte) lo demuestra el facilitador: no se ofrece aquí.
const ROLES = ['Comprador', 'Vendedor', 'Técnico / DBA'];

// Cuestionario (igual en el pre-test y en el post-test). La opción correcta tiene correcta: true.
const PREGUNTAS = [
  {
    titulo: 'Si un comprador cancela un pedido, ¿qué pasa con la prenda?',
    opciones: [
      ['Se elimina del catálogo', false],
      ['Vuelve a estar DISPONIBLE para otros compradores', true],
      ['Queda marcada como vendida', false],
    ],
  },
  {
    titulo: '¿Cada cuánto se hace automáticamente el respaldo lógico de la base de datos de VINT?',
    opciones: [
      ['Una vez al mes', false],
      ['Todos los días a las 2:00 a. m.', true],
      ['Solo cuando alguien lo pide', false],
    ],
  },
  {
    titulo: '¿Cómo se comprueba que un archivo de respaldo no está dañado?',
    opciones: [
      ['Abriéndolo con el Bloc de notas', false],
      ['Verificando su huella SHA-256', true],
      ['Mirando el tamaño del archivo', false],
    ],
  },
  {
    titulo: '¿Por qué la capacitación usa cuentas de prueba y datos ficticios?',
    opciones: [
      ['Porque es más rápido', false],
      ['Para proteger los datos personales de los usuarios reales (Ley 1581)', true],
      ['Porque la base de datos real no funciona', false],
    ],
  },
  {
    titulo: 'Un vendedor con ventas registradas incumple las normas. ¿Qué debe hacer el administrador?',
    opciones: [
      ['Borrar la cuenta y todo su historial', false],
      ['Desactivar la cuenta, conservando el historial de ventas', true],
      ['Cambiarle la contraseña', false],
    ],
  },
];

// Alineada con la Figura 1 del TR-04: claridad, pertinencia, material, duración y aplicabilidad.
const ENCUESTA = [
  'La explicación del facilitador fue clara y fácil de seguir.',
  'El contenido es pertinente para usar VINT en mi rol.',
  'El material de apoyo (lista de chequeo y guía) fue útil.',
  'El tiempo de la sesión fue adecuado.',
  'Me siento capaz de hacer mis tareas en VINT sin ayuda.',
];

const AVISO_DATOS =
  'Solo se solicita tu nombre y el rol asignado en la sesión. Los resultados se usan ' +
  'únicamente para evaluar la capacitación del proyecto VINT (SENA, ficha 3278641), ' +
  'conforme a la Ley 1581 de 2012.';

function crearFormularios() {
  const fecha = Utilities.formatDate(new Date(), 'America/Bogota', 'dd/MM/yyyy');
  const hoja = SpreadsheetApp.create('VINT — Respuestas capacitación ' + fecha);

  const pre = crearBase_(
    'VINT — Pre-test de capacitación',
    'Responde antes de empezar la capacitación, sin ayuda. No importa si no sabes alguna ' +
      'respuesta: sirve para medir lo que aprendemos.\n\n' + AVISO_DATOS
  );
  agregarCuestionario_(pre);
  pre.setConfirmationMessage('¡Gracias! Ahora empezamos la capacitación.');
  pre.setDestination(FormApp.DestinationType.SPREADSHEET, hoja.getId());

  const post = crearBase_(
    'VINT — Post-test y encuesta de satisfacción',
    'Responde al terminar la capacitación, sin ayuda.\n\n' + AVISO_DATOS
  );
  agregarCuestionario_(post);
  post.addPageBreakItem()
    .setTitle('Encuesta de satisfacción')
    .setHelpText('1 = Muy en desacuerdo · 5 = Muy de acuerdo');
  ENCUESTA.forEach(function (texto) {
    post.addScaleItem()
      .setTitle(texto)
      .setBounds(1, 5)
      .setLabels('Muy en desacuerdo', 'Muy de acuerdo')
      .setRequired(true);
  });
  post.addParagraphTextItem().setTitle('¿Qué mejorarías de la capacitación?');
  post.setConfirmationMessage('¡Gracias por participar en la capacitación de VINT!');
  post.setDestination(FormApp.DestinationType.SPREADSHEET, hoja.getId());

  Logger.log('=== PRE-TEST ===');
  Logger.log('Enlace para participantes: ' + pre.getPublishedUrl());
  Logger.log('Editar: ' + pre.getEditUrl());
  Logger.log('=== POST-TEST Y ENCUESTA ===');
  Logger.log('Enlace para participantes: ' + post.getPublishedUrl());
  Logger.log('Editar: ' + post.getEditUrl());
  Logger.log('=== HOJA DE RESPUESTAS ===');
  Logger.log(hoja.getUrl());
}

function crearBase_(titulo, descripcion) {
  const form = FormApp.create(titulo);
  form.setDescription(descripcion)
    .setIsQuiz(true)
    .setCollectEmail(false)
    .setAllowResponseEdits(false)
    .setShowLinkToRespondAgain(false)
    .setProgressBar(true);
  form.addTextItem().setTitle('Nombre completo').setRequired(true);
  form.addMultipleChoiceItem()
    .setTitle('Rol asignado en la capacitación')
    .setChoiceValues(ROLES)
    .setRequired(true);
  return form;
}

function agregarCuestionario_(form) {
  form.addPageBreakItem().setTitle('Cuestionario').setHelpText('5 preguntas · 1 punto cada una.');
  PREGUNTAS.forEach(function (p) {
    const item = form.addMultipleChoiceItem();
    item.setTitle(p.titulo).setPoints(1).setRequired(true);
    item.setChoices(p.opciones.map(function (o) {
      return item.createChoice(o[0], o[1]);
    }));
  });
}
