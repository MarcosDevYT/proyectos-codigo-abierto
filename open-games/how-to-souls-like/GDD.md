# GDD — How to Souls Like
## Documento de Diseño del Juego — Concepto general — Versión 1.0

**Nombre del proyecto:** How to Souls Like (título provisional)  
**Estado:** Idea / Prototipo temprano  
**Equipo:** Marcos (programación, modelos 3D, animaciones) y Gonza (dirección creativa, QA, playtesting)  
**Repositorio:** código abierto bajo licencia MIT (ver `README.md` y `CREDITS.md`)  
**Género:** Action RPG / Soulslike / Comedia absurda  
**Plataforma objetivo:** PC — Steam  
**Motor:** Unity 6  
**Lenguaje:** C#  
**Estilo visual:** Low-poly / Minimalista / Cartoon 3D  
**Referencias principales:** Dark Souls, Elden Ring, Schedule I, How to Fish y cultura de memes.

---

# 1. Concepto del juego

Un videojuego de acción y rol en tercera persona que combina las mecánicas tradicionales de un Soulslike con un universo absurdo, humorístico y completamente disparatado.

La jugabilidad estará inspirada en Dark Souls y Elden Ring: combate exigente, esquivas, stamina, armas, jefes, exploración, progresión de personaje, checkpoints y pérdida de recursos al morir.

La diferencia principal estará en su universo y presentación.

Los personajes, escenarios, armas, objetos y situaciones tendrán una estética sencilla y caricaturesca, similar a Schedule I y How to Fish. El humor estará inspirado en memes de Internet, situaciones cotidianas, referencias culturales y elementos absurdos, con especial presencia de la cultura argentina.

El contraste es fundamental:

- El mundo y sus personajes pueden ser ridículos.
- Las armas pueden ser objetos cotidianos convertidos en instrumentos de combate.
- Los consumibles pueden ser comida y bebidas argentinas.
- Los encuentros pueden tener situaciones inesperadas y humorísticas.
- Sin embargo, el combate debe ser serio, desafiante y satisfactorio.

La intención es que el jugador pueda enfrentarse a un enemigo completamente absurdo y, aun así, experimentar un combate con la tensión y dificultad de un Soulslike tradicional.

## 1.1. Filosofía del diseño

El juego debe priorizar cuatro pilares:

1. **Combate satisfactorio:** mecánicas exigentes, buena respuesta de controles y enemigos con patrones reconocibles.
2. **Humor absurdo:** situaciones inesperadas, referencias culturales, objetos ridículos y personajes memorables.
3. **Libertad de equipamiento:** distintas armas, estilos de combate y posibilidades de progresión.
4. **Exploración y descubrimiento:** escenarios con secretos, NPCs, comerciantes, recompensas y encuentros inesperados.

---

# 2. Dirección artística

## 2.1. Estilo visual

La dirección artística será Low-poly Minimalista / Cartoon 3D.

La principal referencia visual son los personajes de Schedule I y How to Fish.

Características:

- Modelos humanoides sencillos.
- Proporciones humanas simplificadas.
- Cuerpos delgados y geometría de baja complejidad.
- Rostros simples con expresiones intercambiables.
- Texturas y materiales básicos.
- Colores reconocibles y superficies limpias.
- Animaciones sencillas y expresivas.
- Objetos y armas con siluetas fácilmente identificables.

No se busca realismo ni personajes de fantasía elaborados. La simplicidad visual es parte de la identidad del juego.

## 2.2. Personajes

Los personajes deben conservar un estilo visual consistente.

El protagonista, los NPCs y los enemigos compartirán un lenguaje visual sencillo, aunque podrán tener diferentes proporciones, vestimentas y características.

No es necesario que todos tengan el mismo nivel de detalle, pero sí deben parecer pertenecientes al mismo universo.

## 2.3. Escenarios

El mundo podrá combinar elementos:

- Medievales.
- Modernos.
- Urbanos.
- Rurales.
- Surrealistas.
- Inspirados en situaciones y lugares cotidianos.

La mezcla de épocas y referencias no necesita seguir una lógica histórica. Debe responder a la identidad humorística del mundo.

Los escenarios deberán ofrecer espacios para explorar, combatir, encontrar secretos y descubrir personajes.

---

# 3. Protagonista

## 3.1. Concepto actual

El protagonista tiene como base un personaje humanoide masculino, calvo y con ropa interior blanca.

Su diseño utiliza una placa facial completamente lisa para proyectar texturas o calcomanías 2D con expresiones faciales intercambiables.

Esto permite modificar expresiones sin necesitar una geometría facial compleja.

## 3.2. Estado de los assets

- Concepto 2D aprobado.
- Modelo 3D generado.
- Texturizado corregido, sin duplicación errónea en la espalda.
- Malla retopologizada y optimizada a aproximadamente 10.000 triángulos.
- Esqueleto bípedo configurado.
- Rig preparado para recibir animaciones.

## 3.3. Animaciones disponibles

### Locomoción
- Walking.
- Running.
- Roll Dodge.

### Combate
- Left Slash.
- Thrust Slash.
- Axe Spin Attack.
- Weapon Combo 2.
- Heavy Hammer Swing.
- Charged Slash.
- Reaping Swing.
- Archery Shot.
- Walk Forward While Shooting.
- Crouch, Pull and Throw.

### Gestos y emotes
- Sentarse con piernas cruzadas.
- Backflip.
- Rascarse la cabeza.
- Baile cómico.
- Postura de aprobación e inflar el pecho.

### Interacciones
- Recoger objetos del suelo.
- Consumir alimentos.
- Beber bebidas.
- Utilizar consumibles de pie.

## 3.4. Equipamiento

El personaje deberá poder utilizar distintas armas y equipamiento.

El sistema debe contemplar:
- Equipar y desequipar armas.
- Cambiar entre categorías de armas.
- Asociar animaciones a cada categoría.
- Modificar estadísticas mediante equipamiento.
- Incorporar armaduras y prendas cuando se desarrolle el sistema correspondiente.

---

# 4. Sistema de combate

El combate será uno de los sistemas más importantes del proyecto.

La referencia principal será el sistema de combate de Dark Souls y Elden Ring.

## 4.1. Mecánicas principales

- Ataques ligeros.
- Ataques pesados.
- Ataques cargados.
- Combos según el arma.
- Esquiva con invulnerabilidad temporal.
- Bloqueo.
- Parry.
- Gestión de stamina.
- Gestión de vida.
- Daño físico.
- Ventanas de recuperación.
- Animaciones de impacto.
- Hitboxes y detección de colisiones.

## 4.2. Esquiva

La esquiva permitirá evitar ataques mediante una animación de rodar.

Características:
- Consumo de stamina.
- Ventana temporal de invulnerabilidad.
- Recuperación después de esquivar.
- Posibilidad de esquivar en distintas direcciones.
- Animación sincronizada con el movimiento.

## 4.3. Armas

Las armas tendrán características diferentes.

Cada arma podrá tener:
- Daño base.
- Velocidad de ataque.
- Coste de stamina.
- Alcance.
- Tipo de daño.
- Animaciones específicas.
- Escalado con atributos.
- Mejoras y niveles de progresión.

El jugador deberá poder elegir su estilo de combate según las armas que consiga.

## 4.4. Combate a distancia

También se contemplan armas de proyectiles y armas de fuego.

Estas tendrán sus propias animaciones, alcances, tiempos de ataque y posibles limitaciones.

El equilibrio entre armas cuerpo a cuerpo y armas a distancia deberá definirse durante las pruebas de gameplay.

---

# 5. Arsenal de armas

El juego combinará armas medievales convencionales con armas absurdas e improvisadas.

La idea es que los objetos más cotidianos puedan convertirse en armas de combate.

## 5.1. Armas absurdas e improvisadas

| Arma | Concepto |
|---|---|
| Martillo de hormigón | Bloque de cemento roto encajado en un palo. |
| Arco de destapacaños | Arco improvisado que dispara flechas con sopapas. |
| Guadaña de cartel de tránsito | Cartel vial afilado atado a un caño oxidado. |
| Espada de cartel de STOP | Hoja octogonal de chapa. |
| Katana de varilla de construcción | Hierro corrugado con mango encintado. |
| Facas tumberas | Dos hojas caseras atadas con alambre. |
| Hacha caricaturesca | Hoja tosca y desalineada. |
| Sartén abollada | Sartén de hierro fundido utilizada como arma. |
| Pez garrote congelado | Pescado rígido utilizado como mazo. |
| Pato bomba | Patito de goma con una mecha ficticia. |

## 5.2. Armas de fuego absurdas

| Arma | Concepto |
|---|---|
| Pistola de bengalas pez | Disparador náutico que lanza peces luminosos. |
| Arpón de PVC | Tubo plástico con resortes y dardo casero. |
| Minigun de latas | Tambor rotativo hecho de latas oxidadas. |
| Escopeta de caño galvanizado | Arma improvisada con apariencia de caños y cinta aisladora. |
| Bazuco termotanque | Calefón oxidado utilizado como lanzador ficticio. |
| Francotirador de caña de pescar | Caña con reel y mira telescópica. |
| Engrapadora con batería de auto | Disparador absurdo conectado con cables. |
| Microondas lanzador de guisos | Microondas que expulsa tuppers de comida caliente. |

## 5.3. Armas medievales y progresión

Se contemplan distintas categorías con variantes de progresión Tier 1, Tier 2 y Tier 3:

- Espadas.
- Katanas.
- Hachas.
- Dagas.
- Mazos.
- Guadañas.
- Arcos.
- Espadones gigantes.
- Katanas extralargas.

Las versiones superiores deberán tener diferencias visuales y estadísticas.

---

# 6. Objetos de curación y consumibles

Los consumibles tendrán una identidad fuertemente relacionada con la cultura argentina.

La curación no estará representada exclusivamente por pociones tradicionales. Se utilizarán alimentos y bebidas.

## 6.1. Consumibles principales

| Consumible | Concepto |
|---|---|
| Choripán | Choripán con chimichurri verde, envuelto en papel de diario grasiento. |
| Pritty Limón | Botella verde arrugada con etiqueta rasgada. |
| Empanada de carne | Empanada dorada, con repulgue desprolijo y relleno jugoso. |
| Mate | Porongo de calabaza con bombilla metálica y yerba desbordada. |
| Alfajor de maicena | Tapas suaves con dulce de leche y coco rallado. |
| Alfajor triple | Alfajor bañado en chocolate y con abundante dulce de leche. |
| Vino en cartón | Bebida de curación o consumible especial, según el balance. |

## 6.2. Comportamiento de los consumibles

Cada objeto tendrá:
- Animación de consumo.
- Cantidad disponible.
- Efecto sobre la vida u otros atributos.
- Tiempo de utilización.
- Posible restricción durante el combate.

Los efectos y cantidades se definirán durante el balance.

---

# 7. Progresión del personaje

El jugador podrá desarrollar su personaje mediante experiencia, recursos y atributos.

## 7.1. Atributos propuestos

| Atributo | Función prevista |
|---|---|
| Vitalidad | Aumenta la vida máxima. |
| Resistencia | Aumenta la stamina máxima. |
| Fuerza | Mejora el daño de armas pesadas. |
| Destreza | Mejora el rendimiento de armas rápidas. |
| Agilidad | Atributo relacionado con movilidad. |
| Vigor | Atributo pendiente de definir con precisión. |
| Fortuna | Puede influir en recompensas y descubrimientos. |

Los efectos definitivos deberán diseñarse para evitar atributos redundantes.

## 7.2. Niveles y moneda

El jugador obtendrá recursos al derrotar enemigos y completar encuentros.

Nombre provisional de la moneda: **Remordimientos**.

Los recursos podrán utilizarse para:
- Subir de nivel.
- Comprar objetos.
- Mejorar armas.
- Desbloquear equipamiento.

Al morir, el jugador perderá los recursos que lleve encima y podrá intentar recuperarlos regresando al lugar de su muerte.

---

# 8. Mundo y exploración

El mundo será una combinación de fantasía, modernidad, referencias culturales y situaciones absurdas.

La exploración tendrá importancia dentro del juego.

Se contemplan:
- Regiones conectadas o zonas diferenciadas.
- Caminos alternativos.
- Atajos.
- Lugares secretos.
- NPCs.
- Comerciantes.
- Checkpoints.
- Enemigos comunes.
- Encuentros especiales.
- Jefes.
- Objetos ocultos.
- Recompensas por exploración.

La estructura del mundo todavía está pendiente de diseñarse.

No es necesario definir todas las regiones antes de tener un prototipo de combate funcional.

---

# 9. NPCs, comerciantes y tiendas

Los NPCs servirán para dar vida al mundo y ofrecer interacciones.

Se contemplan:
- Comerciantes de armas.
- Comerciantes de consumibles.
- NPCs con diálogos.
- Personajes que ofrecen misiones.
- Personajes que desbloquean servicios.
- NPCs relacionados con la progresión.

Las tiendas permitirán adquirir armas, consumibles y equipamiento mediante la moneda del juego.

La personalidad y el humor de los NPCs deberán estar alineados con el universo absurdo.

---

# 10. Enemigos y jefes

El juego tendrá enemigos comunes, enemigos especiales, mini-jefes y jefes principales.

**Esta sección define los tipos de contenido que deberá soportar el juego, no diseños específicos de personajes.**

No se establecerán todavía nombres, modelos, apariencias ni conceptos visuales de enemigos o jefes.

## 10.1. Enemigos comunes

Deberán ofrecer diferentes comportamientos y dificultades.

Posibles categorías de gameplay:
- Combate cuerpo a cuerpo.
- Ataques rápidos.
- Ataques pesados.
- Ataques a distancia.
- Defensa y bloqueo.
- Emboscadas.
- Enemigos especiales.

## 10.2. Jefes

Los jefes serán encuentros importantes y deberán tener:
- Arena propia.
- Barra de vida.
- Patrones de ataque.
- Ataques especiales.
- Animaciones diferenciadas.
- Ventanas de castigo.
- Posibles fases.
- Recompensas.

La idea es combinar mecánicas de jefes tradicionales de Soulslike con conceptos y situaciones absurdas.

Las referencias a personajes populares, figuras públicas o memes se evaluarán individualmente. Se priorizarán personajes originales y parodias claramente ficticias, sin glorificar figuras responsables de atrocidades.

---

# 11. Checkpoints y muerte

Se propone un sistema de checkpoints similar a las hogueras de Dark Souls.

Nombre provisional: **Puestos de Penitencia**.

Funciones:
- Guardar el progreso.
- Recuperar vida y stamina.
- Permitir subir de nivel.
- Restaurar enemigos comunes.
- Recuperar recursos según las reglas de muerte.
- Servir como punto de reaparición.

Al morir:
- El jugador reaparece en el último checkpoint.
- Pierde los recursos que llevaba.
- Puede intentar recuperar sus recursos en el lugar de la muerte.
- Los enemigos comunes vuelven a aparecer según las reglas del checkpoint.

---

# 12. Inventario y equipamiento

El juego necesitará un inventario para gestionar:
- Armas.
- Consumibles.
- Equipamiento.
- Objetos especiales.
- Recursos.
- Mejoras.

Se deberá contemplar:
- Equipamiento de armas.
- Selección de consumibles.
- Cambio de arma.
- Estadísticas de objetos.
- Capacidad o límites de inventario, si se decide implementarlos.

---

# 13. Sistemas técnicos

El proyecto se desarrollará en Unity 6 con C#.

La arquitectura deberá ser modular, comprensible y fácil de mantener.

## 13.1. Sistemas principales

- Player Controller.
- Player Combat.
- Player Stats.
- Health System.
- Stamina System.
- Weapon System.
- Enemy AI.
- Boss Controller.
- Camera Controller.
- Lock-on System.
- Inventory System.
- Equipment System.
- Progression System.
- Checkpoint System.
- Shop System.
- Interaction System.
- Save System.
- UI System.

## 13.2. Tecnologías previstas

- Unity 6.
- C#.
- Unity Input System.
- Cinemachine.
- Animator.
- ScriptableObjects.
- Blender.
- Modelos y animaciones GLB / FBX.
- Git y GitHub.

## 13.3. Arquitectura

Se utilizará composición mediante componentes y responsabilidades separadas.

Los datos configurables de armas, enemigos y objetos podrán almacenarse en ScriptableObjects.

Se utilizarán interfaces y eventos cuando simplifiquen la comunicación entre sistemas.

No se necesita un backend ni una base de datos externa para la primera versión. El juego será local y utilizará almacenamiento local para las partidas.

---

# 14. Producción de assets

El proyecto utiliza una herramienta externa de generación y creación de modelos 3D, assets y animaciones.

El desarrollo de contenido visual se realizará de manera independiente al desarrollo de sistemas de Unity.

Marcos está trabajando en:
- Modelos 3D.
- Assets.
- Armas.
- Objetos.
- Texturas.
- Animaciones.
- Rigging.
- Preparación de modelos para videojuegos.

Los assets se integrarán progresivamente en Unity.

## 14.1. Estado inicial del contenido

Ya existen avances en:
- Modelo base del protagonista.
- Concepto facial.
- Retopología.
- Rig bípedo.
- Animaciones de locomoción.
- Animaciones de esquiva.
- Animaciones de distintas categorías de armas.
- Animaciones de gestos.
- Animaciones de interacción.
- Conceptos 2D de armas.
- Conceptos 2D de consumibles.

No se debe reemplazar, recrear o modificar automáticamente este contenido sin consultar primero.

Los modelos y animaciones deberán revisarse por compatibilidad, escala, orientación, rig y configuración de importación al integrarse en Unity.

---

# 15. Alcance y objetivos de producción

El objetivo a largo plazo es desarrollar un videojuego completo, comercializable en Steam.

Sin embargo, el proyecto deberá construirse por etapas.

## Etapa 1 — Prototipo técnico

Objetivo: comprobar que el combate es divertido.

Implementar:
- Movimiento.
- Cámara.
- Lock-on.
- Esquiva.
- Vida.
- Stamina.
- Ataque ligero.
- Hitboxes.
- Un enemigo temporal.
- Arena de pruebas.

## Etapa 2 — Sistema de combate

Implementar:
- Ataques ligeros y pesados.
- Combos.
- Bloqueo.
- Parry.
- Variantes de armas.
- Animaciones.
- Daño.
- Feedback visual y sonoro.

## Etapa 3 — Progresión

Implementar:
- Atributos.
- Niveles.
- Moneda.
- Inventario.
- Equipamiento.
- Mejoras de armas.
- Guardado local.

## Etapa 4 — Primer contenido de mundo

Implementar:
- Primera zona.
- Checkpoint.
- NPCs.
- Tienda.
- Consumibles.
- Enemigos.
- Exploración.

## Etapa 5 — Primer encuentro importante

Implementar y probar un encuentro de jefe diseñado específicamente para validar el sistema de combate.

## Etapa 6 — Vertical Slice

Crear una pequeña porción representativa del juego final con:
- Arte integrado.
- Gameplay funcional.
- Audio.
- UI.
- Exploración.
- Combate.
- Progresión.
- Un encuentro importante.

## Etapa 7 — Producción completa

Expandir el contenido según los resultados del vertical slice:
- Regiones.
- Enemigos.
- Jefes.
- NPCs.
- Armas.
- Consumibles.
- Misiones.
- Historia.
- Secretos.

## Etapa 8 — Preparación para Steam

- Optimización.
- Pruebas.
- Compatibilidad con mando.
- Opciones gráficas.
- Menús.
- Guardado.
- Logros.
- Steamworks.
- Página de tienda.
- Preparación del lanzamiento.

---

# 16. Principios de desarrollo

1. El gameplay debe tener prioridad sobre el contenido.
2. No desarrollar sistemas complejos sin necesidad.
3. No construir un mundo enorme antes de validar el prototipo.
4. Reutilizar los modelos y animaciones existentes cuando sea posible.
5. Mantener una dirección artística coherente.
6. No reemplazar assets creados por el desarrollador sin autorización.
7. Cada sistema debe probarse antes de avanzar.
8. Los jefes deben ser desafiantes por sus mecánicas, no simplemente por tener mucha vida.
9. El humor debe formar parte de la identidad del juego, no ser solamente una colección de referencias.
10. El juego debe ser divertido incluso cuando se eliminan temporalmente los elementos humorísticos.

---

# 17. Identidad resumida

Un Soulslike 3D con estética low-poly minimalista, personajes sencillos estilo Schedule I, humor absurdo, armas improvisadas, comida argentina como consumibles y un sistema de combate inspirado en Dark Souls y Elden Ring.

Un mundo donde un objeto cotidiano puede convertirse en un arma, una empanada puede salvarte la vida y una situación completamente ridícula puede terminar en un combate extremadamente difícil.

**La presentación es absurda. El combate es serio.**

---

# 18. Pendientes de decisión

Cuestiones abiertas que conviene resolver antes de avanzar a etapas posteriores.

1. **Título final.** "How to Souls Like" es provisional.
2. **Licencia y distribución comercial.** El código del repositorio es abierto (MIT), pero el objetivo a largo plazo es vender el juego en Steam. Hay que decidir qué licencia llevan los assets (modelos, animaciones, texturas, audio) y si el juego completo se distribuye con ellos. Se anota en `CREDITS.md`.
3. **Origen de los assets.** Los modelos y animaciones se generan con herramientas externas. Antes de publicar o vender hay que verificar los términos de uso comerciales de cada herramienta, registrarlas en `CREDITS.md` y revisar los requisitos de divulgación de contenido generado con IA que pide Steam.
4. **Marcas y referencias.** Nombres como Pritty Limón y las referencias a figuras públicas o memes se evaluarán individualmente antes de una publicación comercial, priorizando personajes originales y parodias claramente ficticias.
5. **Atributos.** Definir el efecto de Vigor y Agilidad, y evitar atributos redundantes.
6. **Equilibrio.** Cantidades y efectos de consumibles, balance entre armas cuerpo a cuerpo y a distancia, y fórmulas de daño.
7. **Estructura del mundo, primera zona y primer jefe.** Pendientes de diseñar después del prototipo de combate.
