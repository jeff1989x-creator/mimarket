// Instalar en el proyecto vinculado a la hoja privada de pedidos.
// Usa una carpeta nueva en Mi unidad del propietario. No publica ni envía copias.
function instalarRespaldoMiMarket() {
  const libro = SpreadsheetApp.getActive();
  if (!libro || !libro.getSheetByName('Pedidos') || !libro.getSheetByName('Productos'))
    throw Error('Abrí el proyecto vinculado a la hoja de pedidos.');
  const origen = DriveApp.getFileById(libro.getId());
  if (origen.getOwner().getEmail() !== Session.getEffectiveUser().getEmail())
    throw Error('El propietario debe instalar el respaldo.');
  const props = PropertiesService.getUserProperties();
  if (!props.getProperty('mmCarpeta'))
    props.setProperty('mmCarpeta', DriveApp.createFolder('MiMarket - respaldos privados').getId());
  props.setProperty('mmOrigen', libro.getId());
  respaldoMiMarket();
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'respaldoMiMarket'))
    ScriptApp.newTrigger('respaldoMiMarket').timeBased().everyDays(1)
      .atHour(3).inTimezone('America/Managua').create();
}

function respaldoMiMarket() {
  const lock = LockService.getUserLock();
  if (!lock.tryLock(5000)) throw Error('Respaldo en curso.');
  try {
    const props = PropertiesService.getUserProperties();
    const carpeta = DriveApp.getFolderById(props.getProperty('mmCarpeta'));
    if (carpeta.isTrashed() || carpeta.getSharingAccess() !== DriveApp.Access.PRIVATE ||
        carpeta.getEditors().length || carpeta.getViewers().length)
      throw Error('La carpeta de respaldos debe ser privada.');
    const fecha = Utilities.formatDate(new Date(), 'America/Managua', 'yyyy-MM-dd');
    const nombre = 'MiMarket pedidos ' + fecha;
    if (carpeta.getFilesByName(nombre).hasNext()) return;
    const origen = DriveApp.getFileById(props.getProperty('mmOrigen'));
    const copia = origen.makeCopy(nombre + ' (sin verificar)', carpeta);
    const libro = SpreadsheetApp.openById(copia.getId());
    for (const hoja of ['Pedidos', 'Productos']) {
      if (!libro.getSheetByName(hoja) || libro.getSheetByName(hoja).getLastRow() < 1)
        throw Error('Revisá la copia incompleta en Drive.');
    }
    copia.setName(nombre);
  } finally {
    lock.releaseLock();
  }
}
