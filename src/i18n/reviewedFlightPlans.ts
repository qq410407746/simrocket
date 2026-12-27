/** Flight-plan instructions reviewed for control keys, units and maneuver terminology. */
export const FLIGHT_PLANS: Readonly<Record<string, readonly [string, string]>> = {
  "Press Space to ignite and lift off. Stay vertical (do not use the attitude keys). The A-7 engine has fixed thrust, so leave the throttle alone.": [
    "Pulsa Espacio para encender y despegar. Mantén la vertical sin usar las teclas de actitud. El motor A-7 tiene empuje fijo, así que deja el acelerador como está.",
    "Appuyez sur Espace pour allumer et décoller. Restez à la verticale sans utiliser les commandes d’attitude. La poussée du moteur A-7 est fixe, laissez la commande des gaz en place."
  ],
  "The engine shuts down after about 143 seconds. Press Space to separate the Mercury spacecraft.": [
    "El motor se apaga tras unos 143 segundos. Pulsa Espacio para separar la nave Mercury.",
    "Le moteur s’arrête après environ 143 secondes. Appuyez sur Espace pour séparer le vaisseau Mercury."
  ],
  "Coast upward past 100 km. Use . to speed up time if desired.": [
    "Asciende por inercia hasta superar los 100 km. Si quieres, usa . para acelerar el tiempo.",
    "Poursuivez la montée sur l’élan au-delà de 100 km. Utilisez . pour accélérer le temps si vous le souhaitez."
  ],
  "The spacecraft falls back into the atmosphere nose-up, with its heat shield facing down. Deceleration can reach well over 10 g.": [
    "La nave vuelve a la atmósfera con el morro hacia arriba y el escudo térmico hacia abajo. La desaceleración puede superar ampliamente los 10 g.",
    "Le vaisseau rentre dans l’atmosphère le nez vers le haut et le bouclier thermique vers le bas. La décélération peut dépasser largement 10 g."
  ],
  "At about 10 km, when the hint says \"Subsonic\", press G to deploy the parachute.": [
    "A unos 10 km, cuando aparezca «Subsónico», pulsa G para desplegar el paracaídas.",
    "Vers 10 km, lorsque l’indication « Subsonique » apparaît, appuyez sur G pour déployer le parachute."
  ],
  "Press Space to ignite and lift off. Stay vertical at first.": [
    "Pulsa Espacio para encender y despegar. Al principio mantén la vertical.",
    "Appuyez sur Espace pour allumer et décoller. Restez d’abord à la verticale."
  ],
  "At 300 m/s (about 50 seconds after liftoff), hold D to tilt 10–15° east (pitch 75–80°). Release it, then press R for prograde hold.": [
    "A 300 m/s (unos 50 segundos después del despegue), mantén D para inclinar 10–15° al este (cabeceo 75–80°). Suelta y pulsa R para mantener la orientación prógrada.",
    "À 300 m/s (environ 50 secondes après le décollage), maintenez D pour incliner de 10–15° vers l’est (tangage 75–80°). Relâchez puis appuyez sur R pour le maintien prograde."
  ],
  "After engine shutdown, press Space to separate the spacecraft. Press T for retrograde hold, with the heat shield facing forward.": [
    "Tras apagar el motor, pulsa Espacio para separar la nave. Pulsa T para mantener la orientación retrógrada, con el escudo térmico hacia delante.",
    "Après l’arrêt du moteur, appuyez sur Espace pour séparer le vaisseau. Appuyez sur T pour maintenir l’orientation rétrograde, bouclier thermique vers l’avant."
  ],
  "After passing the highest point, fall back into the atmosphere. Keep retrograde hold until deceleration is over.": [
    "Tras pasar el punto más alto, vuelve a la atmósfera. Mantén la orientación retrógrada hasta terminar de frenar.",
    "Après le point le plus haut, rentrez dans l’atmosphère. Maintenez l’orientation rétrograde jusqu’à la fin de la décélération."
  ],
  "When the hint says \"Subsonic\", press G to deploy the parachute. Once the main parachute opens, you may press H to jettison the heat shield.": [
    "Cuando aparezca «Subsónico», pulsa G para desplegar el paracaídas. Una vez abierto el principal, puedes pulsar H para desprender el escudo térmico.",
    "Lorsque « Subsonique » apparaît, appuyez sur G pour déployer le parachute. Une fois le parachute principal ouvert, H permet de larguer le bouclier thermique."
  ],
  "Press Space to ignite and lift off. At about 60 m/s, hold D to tilt 2–3° east (pitch 87–88°), then release.": [
    "Pulsa Espacio para encender y despegar. A unos 60 m/s mantén D para inclinar 2–3° al este (cabeceo 87–88°) y suelta.",
    "Appuyez sur Espace pour allumer et décoller. Vers 60 m/s, maintenez D pour incliner de 2–3° vers l’est (tangage 87–88°), puis relâchez."
  ],
  "About 5 seconds later, press R for prograde hold. The rocket follows its velocity while gravity bends the trajectory.": [
    "Unos 5 segundos después pulsa R para mantener la orientación prógrada. El cohete sigue la dirección de su velocidad mientras la gravedad curva la trayectoria.",
    "Environ 5 secondes plus tard, appuyez sur R pour le maintien prograde. La fusée suit sa vitesse tandis que la gravité courbe la trajectoire."
  ],
  "At about 2 minutes the four boosters burn out: press Space to jettison them while the core keeps firing. Press R to return to manual control.": [
    "A los 2 minutos aproximadamente se agotan los cuatro aceleradores. Pulsa Espacio para separarlos mientras el núcleo sigue funcionando. Pulsa R para volver al control manual.",
    "Vers 2 minutes, les quatre propulseurs d’appoint s’épuisent. Appuyez sur Espace pour les larguer pendant que le corps central continue à brûler. Appuyez sur R pour revenir au contrôle manuel."
  ],
  "Use pitch to manage vertical speed: lower the nose if climbing too fast, raise it if starting to descend, and bring vertical speed to 0 near 200 km. When the core burns out, press Space to separate it and ignite the third stage.": [
    "Controla la velocidad vertical con el cabeceo. Baja el morro si asciendes demasiado rápido y súbelo si empiezas a descender. Acerca la velocidad vertical a 0 a unos 200 km. Al agotarse el núcleo, pulsa Espacio para separarlo y encender la tercera etapa.",
    "Réglez la vitesse verticale avec le tangage. Abaissez le nez si la montée est trop rapide, relevez-le si la descente commence et ramenez la vitesse verticale à 0 vers 200 km. À l’épuisement du corps central, appuyez sur Espace pour le séparer et allumer le troisième étage."
  ],
  "Press X to shut down when periapsis reaches 150 km or more. Hold for 10 seconds to confirm the orbit. If the third stage runs dry just short, press Space to drop it and ignite the service module engine to finish.": [
    "Pulsa X para apagar cuando el periapsis alcance al menos 150 km. Mantén 10 segundos para confirmar la órbita. Si falta un poco de velocidad al agotarse la tercera etapa, pulsa Espacio para separarla y completa con el motor del módulo de servicio.",
    "Appuyez sur X pour arrêter lorsque le périastre atteint au moins 150 km. Maintenez 10 secondes pour confirmer l’orbite. Si le troisième étage s’épuise juste avant, séparez-le avec Espace et terminez avec le moteur du module de service."
  ],
  "Press T for retrograde hold and wait for the spacecraft to turn around. Use . to speed up time if desired.": [
    "Pulsa T para mantener la orientación retrógrada y espera a que la nave gire. Si quieres, usa . para acelerar el tiempo.",
    "Appuyez sur T pour le maintien rétrograde et attendez que le vaisseau tourne. Utilisez . pour accélérer le temps si besoin."
  ],
  "Press Space to enable the service module engine and Z to ignite. When periapsis drops to 0–50 km, press X to shut down.": [
    "Pulsa Espacio para habilitar el motor del módulo de servicio y Z para encenderlo. Cuando el periapsis baje a 0–50 km, pulsa X para apagarlo.",
    "Appuyez sur Espace pour activer le moteur du module de service et sur Z pour l’allumer. Quand le périastre descend à 0–50 km, appuyez sur X pour l’arrêter."
  ],
  "Press Space to jettison the service and orbital modules. Press Y for trimmed reentry (lift up, about 4–5 g), or keep retrograde hold (ballistic, about 8 g).": [
    "Pulsa Espacio para separar los módulos de servicio y orbital. Pulsa Y para la reentrada compensada (sustentación hacia arriba, unos 4–5 g) o conserva la orientación retrógrada (balística, unos 8 g).",
    "Appuyez sur Espace pour larguer les modules de service et orbital. Appuyez sur Y pour la rentrée compensée (portance vers le haut, environ 4–5 g), ou gardez le maintien rétrograde (balistique, environ 8 g)."
  ],
  "Use . to speed up the coast to the atmosphere. Hold attitude during reentry and watch the thermal panel on the right.": [
    "Usa . para acelerar el vuelo por inercia hasta la atmósfera. Mantén la actitud durante la reentrada y observa el panel térmico de la derecha.",
    "Utilisez . pour accélérer le vol sur l’élan jusqu’à l’atmosphère. Maintenez l’attitude pendant la rentrée et surveillez le panneau thermique à droite."
  ],
  "When the hint says \"Subsonic\", press G to deploy the parachute. After the main parachute opens, press H to jettison the heat shield.": [
    "Cuando aparezca «Subsónico», pulsa G para desplegar el paracaídas. Una vez abierto el principal, pulsa H para desprender el escudo térmico.",
    "Lorsque « Subsonique » apparaît, appuyez sur G pour déployer le parachute. Une fois le principal ouvert, appuyez sur H pour larguer le bouclier thermique."
  ],
  "Reach orbit as in First Orbit: tilt 2–3° east → prograde hold → jettison boosters → manage vertical speed with pitch → stage → shut down once periapsis is above 150 km.": [
    "Alcanza la órbita como en Primera órbita. Inclina 2–3° al este, mantén la orientación prógrada, separa los aceleradores, regula la velocidad vertical con el cabeceo, separa etapas y apaga con el periapsis por encima de 150 km.",
    "Atteignez l’orbite comme dans Première orbite. Inclinez de 2–3° vers l’est, maintenez l’orientation prograde, larguez les propulseurs, réglez la vitesse verticale au tangage, séparez les étages et arrêtez au-delà de 150 km de périastre."
  ],
  "After the orbit is confirmed, press Space to drop the third stage (if still attached), press T for retrograde hold, and once turned around press Z to fire the service module engine. Lower periapsis to 0–50 km, then press X to shut down.": [
    "Tras confirmar la órbita, pulsa Espacio para separar la tercera etapa si sigue unida. Pulsa T para orientación retrógrada y, tras el giro, Z para encender el motor de servicio. Baja el periapsis a 0–50 km y pulsa X.",
    "Une fois l’orbite confirmée, appuyez sur Espace pour séparer le troisième étage s’il est encore attaché. Appuyez sur T pour le maintien rétrograde puis, une fois tourné, sur Z pour allumer le moteur de service. Abaissez le périastre à 0–50 km et appuyez sur X."
  ],
  "Press Space to jettison the service and orbital modules, then press Y for trimmed reentry.": [
    "Pulsa Espacio para separar los módulos de servicio y orbital, y luego Y para la reentrada compensada.",
    "Appuyez sur Espace pour larguer les modules de service et orbital, puis sur Y pour la rentrée compensée."
  ],
  "Reenter and decelerate. When the hint says \"Subsonic\", press G to deploy the parachute. After the main parachute opens, press H to jettison the heat shield.": [
    "Reentra y frena. Cuando aparezca «Subsónico», pulsa G para abrir el paracaídas. Tras abrirse el principal, pulsa H para desprender el escudo térmico.",
    "Rentrez et ralentissez. Lorsque « Subsonique » apparaît, appuyez sur G pour ouvrir le parachute. Une fois le principal ouvert, appuyez sur H pour larguer le bouclier thermique."
  ],
  "Press Space to ignite and lift off. At about 60 m/s, hold D to tilt east while tapping W on and off. At 2–3° of tilt (pitch 87–88°) the heading should read 060–065°; release.": [
    "Pulsa Espacio para encender y despegar. A unos 60 m/s mantén D para inclinar al este mientras pulsas W de forma intermitente. Con 2–3° de inclinación (cabeceo 87–88°), el rumbo debe ser 060–065°. Suelta las teclas.",
    "Appuyez sur Espace pour allumer et décoller. Vers 60 m/s, maintenez D pour incliner vers l’est tout en tapotant W. À 2–3° d’inclinaison (tangage 87–88°), le cap doit être 060–065°. Relâchez."
  ],
  "About 5 seconds later, press R for prograde hold. When the boosters burn out, press Space to jettison them, then press R to return to manual control.": [
    "Unos 5 segundos después pulsa R para orientación prógrada. Al agotarse los aceleradores, pulsa Espacio para separarlos y R para volver al control manual.",
    "Environ 5 secondes plus tard, appuyez sur R pour le maintien prograde. À l’épuisement des propulseurs, appuyez sur Espace pour les séparer puis sur R pour revenir au contrôle manuel."
  ],
  "Use D to lower the nose and A to raise it, managing vertical speed as in First Orbit. When the core burns out, press Space to stage.": [
    "Usa D para bajar el morro y A para subirlo. Regula la velocidad vertical como en Primera órbita. Cuando se agote el núcleo, pulsa Espacio para separar la etapa.",
    "Utilisez D pour abaisser le nez et A pour le relever. Réglez la vitesse verticale comme dans Première orbite. À l’épuisement du corps central, appuyez sur Espace pour séparer l’étage."
  ],
  "Watch the inclination readout on the left: below 51.6°, tap W to steer north; above it, tap S. Steer more for a large error and straighten as it closes.": [
    "Observa la inclinación a la izquierda. Por debajo de 51,6°, pulsa W para ir al norte; por encima, pulsa S. Corrige más si el error es grande y endereza al acercarte al objetivo.",
    "Surveillez l’inclinaison à gauche. Sous 51,6°, tapotez W pour aller vers le nord ; au-dessus, utilisez S. Corrigez davantage si l’écart est grand, puis redressez à l’approche de la cible."
  ],
  "When periapsis is above 150 km and inclination is within 51.6° ± 2°, press X to shut down and hold for 10 seconds.": [
    "Cuando el periapsis supere 150 km y la inclinación esté dentro de 51,6° ± 2°, pulsa X para apagar y mantén 10 segundos.",
    "Quand le périastre dépasse 150 km et que l’inclinaison est dans la plage 51,6° ± 2°, appuyez sur X pour arrêter et maintenez 10 secondes."
  ],
  "Press Space to ignite and lift off. At about 100 m/s, hold S to tilt about 1.5° south (pitch 88.5°, heading about 180°), then release. Too little tilt lofts the trajectory and pushes apoapsis above 600 km.": [
    "Pulsa Espacio para encender y despegar. A unos 100 m/s mantén S para inclinar unos 1,5° al sur (cabeceo 88,5°, rumbo unos 180°) y suelta. Si inclinas poco, la trayectoria sube demasiado y el apoapsis supera 600 km.",
    "Appuyez sur Espace pour allumer et décoller. Vers 100 m/s, maintenez S pour incliner d’environ 1,5° vers le sud (tangage 88,5°, cap environ 180°), puis relâchez. Une inclinaison insuffisante pousse l’apoastre au-dessus de 600 km."
  ],
  "About 5 seconds later, press R for prograde hold. Near core burnout the g-load climbs above 5 g: press ↓ to throttle down. After burnout, press Space to stage, then press R to return to manual control.": [
    "Unos 5 segundos después pulsa R para orientación prógrada. Cerca del fin de combustión del núcleo, la carga supera 5 g: pulsa ↓ para reducir el empuje. Tras el apagado, pulsa Espacio para separar la etapa y R para control manual.",
    "Environ 5 secondes plus tard, appuyez sur R pour le maintien prograde. En fin de combustion du corps central, la surcharge dépasse 5 g : appuyez sur ↓ pour réduire la poussée. Après extinction, séparez l’étage avec Espace puis revenez au contrôle manuel avec R."
  ],
  "When flying south, S lowers the nose and W raises it. Manage vertical speed as in First Orbit. Press F to jettison the fairing once out of the atmosphere.": [
    "Al volar al sur, S baja el morro y W lo sube. Regula la velocidad vertical como en Primera órbita. Al salir de la atmósfera, pulsa F para separar el carenado.",
    "Vers le sud, S abaisse le nez et W le relève. Réglez la vitesse verticale comme dans Première orbite. Hors de l’atmosphère, appuyez sur F pour larguer la coiffe."
  ],
  "Watch the inclination. Below 90° means some eastward speed remains: tap A to steer west. Above 90°, tap D instead.": [
    "Observa la inclinación. Por debajo de 90° queda velocidad hacia el este: pulsa A para corregir al oeste. Por encima de 90°, usa D.",
    "Surveillez l’inclinaison. Sous 90°, il reste une vitesse vers l’est : utilisez A pour corriger vers l’ouest. Au-dessus de 90°, utilisez D."
  ],
  "When periapsis is above 150 km and inclination is within 90° ± 3°, press X to shut down and hold for 10 seconds.": [
    "Cuando el periapsis supere 150 km y la inclinación esté dentro de 90° ± 3°, pulsa X para apagar y mantén 10 segundos.",
    "Quand le périastre dépasse 150 km et que l’inclinaison est dans la plage 90° ± 3°, appuyez sur X pour arrêter et maintenez 10 secondes."
  ],
  "Align with the port and approach the 12 m hold point. Use 10× to speed up.": [
    "Alinea los puertos y acércate al punto de espera de 12 m. Puedes usar 10× para acelerar.",
    "Alignez les ports et approchez du point d’attente à 12 m. Utilisez 10× pour accélérer."
  ],
  "Wait for five stable seconds and select slow docking when cleared.": [
    "Espera cinco segundos de estabilidad y selecciona el acoplamiento lento cuando se autorice.",
    "Attendez cinq secondes de stabilité et sélectionnez l’amarrage lent dès que vous y êtes autorisé."
  ],
  "Switch from fast to slow early. Brake or retreat to 12 m to realign.": [
    "Cambia pronto de aproximación rápida a lenta. Frena o retrocede a 12 m para realinearte.",
    "Passez assez tôt de l’approche rapide à l’approche lente. Freinez ou reculez à 12 m pour vous réaligner."
  ],
  "Launch east and tilt 1° at 100 m/s. Hold prograde, throttle down near 5 g, stage and jettison the fairing.": [
    "Lanza hacia el este e inclina 1° a 100 m/s. Mantén la orientación prógrada, reduce el empuje cerca de 5 g, separa etapas y desprende el carenado.",
    "Lancez vers l’est et inclinez de 1° à 100 m/s. Maintenez l’orientation prograde, réduisez la poussée près de 5 g, séparez les étages et larguez la coiffe."
  ],
  "Shut down with periapsis above 150 km and wait for parking orbit confirmation.": [
    "Apaga con el periapsis por encima de 150 km y espera la confirmación de la órbita de aparcamiento.",
    "Coupez le moteur avec un périastre supérieur à 150 km et attendez la confirmation de l’orbite de stationnement."
  ],
  "Plan GTO injection on the map. Point at the maneuver and ignite half a burn duration early. Check apoapsis and trim prograde to about 35,793 km.": [
    "Planifica la inyección GTO en el mapa. Apunta a la maniobra y enciende con media duración de antelación. Comprueba el apoapsis y ajusta con empuje prógrado hasta unos 35.793 km.",
    "Planifiez l’injection GTO sur la carte. Pointez vers la manœuvre et allumez une demi-durée de combustion à l’avance. Vérifiez l’apoastre et ajustez en prograde vers 35 793 km."
  ],
  "Coast for ten seconds to confirm GTO. Compare the two apsis altitudes.": [
    "Vuela por inercia diez segundos para confirmar la GTO. Compara las altitudes de ambos ápsides.",
    "Poursuivez dix secondes sur l’élan pour confirmer la GTO. Comparez les altitudes des deux apsides."
  ],
  "Launch east. At about 100 m/s tilt 1°, then use prograde hold for the gravity turn; throttle down near core burnout to keep the g-load under 5 g, then stage and jettison the fairing.": [
    "Lanza al este. A unos 100 m/s inclina 1° y usa orientación prógrada para el giro gravitatorio. Reduce el empuje al final del núcleo para mantener la carga bajo 5 g; separa etapas y carenado.",
    "Lancez vers l’est. Vers 100 m/s, inclinez de 1° puis utilisez le maintien prograde pour le virage gravitationnel. Réduisez la poussée en fin de combustion du corps central pour rester sous 5 g, puis séparez les étages et la coiffe."
  ],
  "On the upper stage, use pitch to control vertical speed. Shut down once periapsis reaches 150 km and wait for the parking orbit to be confirmed.": [
    "En la etapa superior regula la velocidad vertical con el cabeceo. Apaga al llegar a 150 km de periapsis y espera la confirmación de la órbita de aparcamiento.",
    "À l’étage supérieur, réglez la vitesse verticale au tangage. Coupez lorsque le périastre atteint 150 km et attendez la confirmation de l’orbite de stationnement."
  ],
  "Open the map and create a GTO injection node. Point at the maneuver and ignite half the estimated burn time before the node. When the remaining Δv is near 0, check apoapsis; if it is low, burn prograde until about 35,793 km, then shut down.": [
    "Abre el mapa y crea un nodo de inyección GTO. Apunta a la maniobra y enciende la mitad del tiempo estimado antes del nodo. Cuando quede casi 0 de Δv, revisa el apoapsis; si es bajo, aplica empuje prógrado hasta unos 35.793 km y apaga.",
    "Ouvrez la carte et créez un nœud d’injection GTO. Pointez vers la manœuvre et allumez une demi-durée estimée avant le nœud. Quand le Δv restant approche 0, vérifiez l’apoastre ; s’il est trop bas, brûlez en prograde jusqu’à environ 35 793 km, puis coupez."
  ],
  "Clear the old node and create an equatorial circularization node. At the equator crossing near apoapsis, change the velocity to that of an equatorial circular orbit, removing the 28.5° inclination at the same time.": [
    "Borra el nodo anterior y crea uno de circularización ecuatorial. Al cruzar el ecuador cerca del apoapsis, cambia la velocidad a la de una órbita circular ecuatorial y elimina a la vez la inclinación de 28,5°.",
    "Effacez l’ancien nœud et créez un nœud de circularisation équatoriale. Au passage de l’équateur près de l’apoastre, adoptez la vitesse d’une orbite circulaire équatoriale tout en supprimant l’inclinaison de 28,5°."
  ],
  "After shutdown, check the synchronous diagnostics. Refine with circularization, synchronous-altitude and inclination-correction nodes as needed.": [
    "Tras apagar, revisa los diagnósticos de sincronía. Si hace falta, afina con nodos de circularización, altitud síncrona y corrección de inclinación.",
    "Après l’arrêt, vérifiez les diagnostics de synchronisme. Au besoin, affinez avec des nœuds de circularisation, d’altitude synchrone et de correction d’inclinaison."
  ],
  "Once the GEO objective is complete, deploy the satellite and wait for post-deployment GEO confirmation.": [
    "Cuando completes el objetivo GEO, despliega el satélite y espera la confirmación de GEO tras la separación.",
    "Une fois l’objectif GEO atteint, déployez le satellite et attendez la confirmation GEO après séparation."
  ]
};
