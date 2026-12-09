/* ============================================================
   CONFIGURACIÓN · PRE-USO DIGITAL
   Cambia aquí empresa, logo, checklists y la base de datos.
   ============================================================ */
window.CFG = {
  empresa: 'MANTTO · DEMO',
  proyecto: 'PROYECTO DEMO',
  logo: 'logo.png',
  codigoFormato: 'FOR-EQ-001 · Rev. 0',

  // Base de datos:
  //   demo   → todo queda en este celular (para probar y mostrar)
  //   google → Google Sheets con Apps Script (pega la URL /exec)
  backend: { tipo: 'demo', url: '' },

  turnos: ['DIA', 'NOCHE'],
  frentes: ['TALLER', 'FRENTE NORTE', 'FRENTE SUR', 'CANTERA', 'PLANTA'],
  sondeoSeg: 30,            // cada cuántos segundos revisa si el supervisor aprobó

  /* Checklists por tipo. Un ítem que empieza con "!" es CRÍTICO:
     si está en MALO el equipo NO opera y se avisa a Mantenimiento.  */
  checklists: {
    'LINEA AMARILLA': [
      ['DOCUMENTOS Y SEGURIDAD', ['!Extintor operativo y con carga vigente', 'Kit antiderrame', 'Botiquín', '!Cinturón de seguridad', '!Alarma de retroceso', 'Circulina / baliza', 'Tarjeta de propiedad y SOAT / póliza']],
      ['NIVELES', ['!Aceite de motor', 'Refrigerante', '!Aceite hidráulico', 'Aceite de transmisión', 'Combustible', 'Agua del limpiaparabrisas']],
      ['MOTOR Y SISTEMAS', ['Fugas de aceite, combustible o refrigerante', 'Fajas y mangueras', 'Filtro de aire / indicador de restricción', 'Batería y bornes', 'Tablero e indicadores sin alarmas']],
      ['HIDRÁULICO Y TREN DE RODAJE', ['!Mangueras y cilindros hidráulicos sin fugas', 'Pines y bocinas engrasados', 'Neumáticos / orugas y zapatas', 'Cuchara / hoja / cucharón y dientes', 'Pernos de ruedas o zapatas']],
      ['CABINA Y OPERACIÓN', ['!Frenos de servicio y estacionamiento', '!Dirección', 'Luces delanteras y posteriores', 'Espejos y vidrios', 'Limpiaparabrisas', 'Bocina', 'Asiento y pasamanos', 'Escaleras y peldaños']]
    ],
    'CAMION': [
      ['DOCUMENTOS Y SEGURIDAD', ['!Extintor operativo y con carga vigente', 'Kit antiderrame', 'Botiquín', 'Conos y tacos', '!Cinturón de seguridad', '!Alarma de retroceso', 'Tarjeta de propiedad, SOAT y revisión técnica', 'Circulina']],
      ['NIVELES', ['!Aceite de motor', 'Refrigerante', 'Líquido de frenos / aire comprimido', 'Aceite hidráulico (tolva / bomba)', 'Combustible']],
      ['MOTOR Y CHASIS', ['Fugas de aceite, combustible o refrigerante', 'Fajas y mangueras', 'Batería y bornes', 'Muelles, amortiguadores y barras', 'Quinta rueda / tolva / tanque sin daños']],
      ['NEUMÁTICOS', ['!Neumáticos delanteros (presión y cortes)', 'Neumáticos posteriores', 'Llanta de repuesto', 'Tuercas de ruedas completas']],
      ['CABINA Y OPERACIÓN', ['!Frenos de servicio y estacionamiento', '!Dirección', 'Luces (bajas, altas, freno, direccionales)', 'Espejos y vidrios', 'Limpiaparabrisas', 'Bocina', 'Tablero sin alarmas', 'Tacógrafo / GPS']]
    ],
    'LIVIANO': [
      ['DOCUMENTOS Y SEGURIDAD', ['!Extintor operativo y con carga vigente', 'Botiquín', 'Triángulos / conos', '!Cinturones de seguridad', 'Tarjeta de propiedad, SOAT y revisión técnica', 'Pértiga y circulina']],
      ['NIVELES Y MOTOR', ['!Aceite de motor', 'Refrigerante', 'Líquido de frenos', 'Combustible', 'Fugas visibles']],
      ['NEUMÁTICOS', ['!Neumáticos (presión, cortes, cocada)', 'Llanta de repuesto, gata y llave de ruedas']],
      ['CABINA Y OPERACIÓN', ['!Frenos', '!Dirección', 'Luces (bajas, altas, freno, direccionales, retroceso)', 'Espejos y vidrios', 'Limpiaparabrisas', 'Bocina', 'Alarma de retroceso', 'Tablero sin alarmas']]
    ],
    'ESTACIONARIO': [
      ['SEGURIDAD', ['!Extintor cercano y con carga vigente', 'Kit antiderrame / bandeja de contención', '!Guardas de protección completas', '!Puesta a tierra conectada', 'Señalización y delimitación']],
      ['NIVELES Y MOTOR', ['!Aceite de motor', 'Refrigerante', 'Combustible', 'Fugas de aceite o combustible', 'Filtro de aire', 'Batería y bornes']],
      ['ELÉCTRICO Y OPERACIÓN', ['!Cables y tomacorrientes sin daños', 'Tablero e indicadores', '!Parada de emergencia', 'Breakers / interruptores', 'Ruidos o vibraciones anormales']]
    ]
  },

  /* ---------- DATOS DEL MODO DEMO (con Google se leen de la hoja) ---------- */
  demo: {
    equipos: [
      ['CF-01', 'CARGADOR FRONTAL', 'LINEA AMARILLA', '', 'CATERPILLAR', '950', 'HR', 'CANTERA'],
      ['EX-01', 'EXCAVADORA', 'LINEA AMARILLA', '', 'CATERPILLAR', '326', 'HR', 'FRENTE NORTE'],
      ['EX-02', 'EXCAVADORA', 'LINEA AMARILLA', '', 'KOMATSU', 'PC210', 'HR', 'FRENTE SUR'],
      ['MN-01', 'MOTONIVELADORA', 'LINEA AMARILLA', '', 'CATERPILLAR', '140', 'HR', 'FRENTE NORTE'],
      ['RT-01', 'RETROEXCAVADORA', 'LINEA AMARILLA', '', 'CATERPILLAR', '420', 'HR', 'FRENTE SUR'],
      ['RD-01', 'RODILLO VIBRATORIO', 'LINEA AMARILLA', '', 'CATERPILLAR', 'CS11', 'HR', 'FRENTE NORTE'],
      ['VQ-01', 'CAMIÓN VOLQUETE', 'CAMION', 'ABC-101', 'MERCEDES BENZ', 'AROCS', 'KM', 'CANTERA'],
      ['VQ-02', 'CAMIÓN VOLQUETE', 'CAMION', 'ABC-102', 'MERCEDES BENZ', 'AROCS', 'KM', 'CANTERA'],
      ['VQ-03', 'CAMIÓN VOLQUETE', 'CAMION', 'ABC-103', 'VOLVO', 'FMX', 'KM', 'FRENTE NORTE'],
      ['CS-01', 'CISTERNA DE AGUA', 'CAMION', 'ABC-201', 'MERCEDES BENZ', 'ATEGO', 'KM', 'FRENTE SUR'],
      ['CC-01', 'CISTERNA DE COMBUSTIBLE', 'CAMION', 'ABC-301', 'VOLKSWAGEN', '17.210', 'KM', 'TALLER'],
      ['CM-01', 'CAMIONETA', 'LIVIANO', 'ABC-401', 'TOYOTA', 'HILUX', 'KM', 'TALLER'],
      ['CM-02', 'CAMIONETA', 'LIVIANO', 'ABC-402', 'TOYOTA', 'HILUX', 'KM', 'FRENTE NORTE'],
      ['MB-01', 'MINIBÚS', 'LIVIANO', 'ABC-501', 'TOYOTA', 'HIACE', 'KM', 'TALLER'],
      ['GE-01', 'GRUPO ELECTRÓGENO', 'ESTACIONARIO', '', 'CUMMINS', 'C150', 'HR', 'PLANTA'],
      ['MS-01', 'MOTOSOLDADORA', 'ESTACIONARIO', '', 'LINCOLN', 'VANTAGE 500', 'HR', 'TALLER'],
      ['CP-01', 'COMPRESOR', 'ESTACIONARIO', '', 'ATLAS COPCO', 'XAS 185', 'HR', 'PLANTA']
    ],
    // DNI, nombre, cargo, equipo asignado  (PIN inicial = últimos 4 del DNI)
    operadores: [
      ['40112233', 'LUIS RAMOS QUISPE', 'OPERADOR DE CARGADOR', 'CF-01'],
      ['41223344', 'MARCO TORRES DÍAZ', 'OPERADOR DE EXCAVADORA', 'EX-01'],
      ['42334455', 'JOSÉ HUAMÁN LÓPEZ', 'OPERADOR DE EXCAVADORA', 'EX-02'],
      ['43445566', 'CARLOS MENDOZA RÍOS', 'OPERADOR DE MOTONIVELADORA', 'MN-01'],
      ['44556677', 'ANA PAREDES SOTO', 'OPERADOR DE RETROEXCAVADORA', 'RT-01'],
      ['45667788', 'PEDRO CASTRO VEGA', 'CONDUCTOR DE VOLQUETE', 'VQ-01'],
      ['46778899', 'JORGE FLORES CRUZ', 'CONDUCTOR DE VOLQUETE', 'VQ-02'],
      ['47889900', 'RAÚL CHÁVEZ PINTO', 'CONDUCTOR DE CISTERNA', 'CS-01'],
      ['48990011', 'MIGUEL ROJAS LEÓN', 'CONDUCTOR', 'CM-01'],
      ['49001122', 'VÍCTOR SALAS NÚÑEZ', 'OPERADOR DE EQUIPO ESTACIONARIO', 'GE-01'],
      ['40223311', 'ÁNGEL QUISPE MAMANI', 'CONDUCTOR DE VOLQUETE', 'VQ-03'],
      ['41334422', 'DIEGO CANO REYES', 'OPERADOR DE RODILLO', 'RD-01'],
      ['42445533', 'WILMER POMA ARIAS', 'CONDUCTOR DE CISTERNA', 'CC-01'],
      ['43556644', 'ROSA LIMA TORRES', 'CONDUCTORA', 'CM-02'],
      ['44667755', 'FREDDY SOSA VILCA', 'CONDUCTOR DE MINIBÚS', 'MB-01'],
      ['45778866', 'IVÁN MEZA CRUZ', 'SOLDADOR', 'MS-01'],
      ['46889977', 'NÉSTOR ROJAS PAZ', 'OPERADOR DE EQUIPO ESTACIONARIO', 'CP-01']
    ],
    // fotocheck, nombre, cargo, frente, rol, PIN, guardia: días desde el 1er día laborado (negativo = aún no baja), régimen
    supervisores: [
      ['S-101', 'RICARDO VARGAS', 'SUPERINTENDENTE DE EQUIPOS', 'TODOS', 'SUPERINTENDENTE', '1111', 3, '21x7'],
      ['S-201', 'JULIO MEDINA', 'SUPERVISOR DE CAMPO', 'FRENTE NORTE', 'SUPERVISOR', '2222', 5, '21x7'],
      ['S-202', 'ÓSCAR LUNA', 'SUPERVISOR DE CAMPO', 'FRENTE NORTE', 'SUPERVISOR', '2223', 24, '21x7'],
      ['S-203', 'ELENA RUIZ', 'SUPERVISORA DE CAMPO', 'FRENTE SUR', 'SUPERVISOR', '3333', 10, '21x7'],
      ['S-204', 'FERNANDO GIL', 'CAPATAZ', 'CANTERA', 'SUPERVISOR', '4444', 2, '14x7'],
      ['S-205', 'SONIA PRADO', 'SUPERVISORA DE TALLER', 'TALLER', 'SUPERVISOR', '5555', 8, '21x7'],
      ['S-206', 'HUGO TELLO', 'SUPERVISOR DE PLANTA', 'PLANTA', 'SUPERVISOR', '6666', 12, '21x7'],
      ['M-301', 'PLANEAMIENTO MANTTO', 'PLANNER DE MANTENIMIENTO', 'TODOS', 'MANTENIMIENTO', '9999', '', '']
    ]
  }
};
