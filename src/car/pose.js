// Puts a car where its state says: body, wheels, roof gun towards the aim and shadow casters.
import * as THREE from 'three';
import { WHEEL_R } from './body.js';

// s: x, y, h, yaw, pitch, roll, speed, steer. turned: metres rolled so far. toSun: shift of the shadow casters.
export function poseCar({ root, chassis, turret, wheels, shadows }, s, turned, aim, toSun) {
  root.position.set(s.x, s.h, -s.y); root.rotation.set(-s.pitch, s.yaw + Math.PI / 2, s.roll);
  for (const w of wheels) { w.roll.rotation.x = turned / WHEEL_R; if (w.front) w.hub.rotation.y = s.steer * 0.5 / (1 + Math.abs(s.speed) * 0.03); }
  root.updateMatrixWorld(true);
  const local = chassis.worldToLocal(aim.clone()).sub(turret.position);
  turret.rotation.set(-THREE.MathUtils.clamp(Math.atan2(local.y, Math.hypot(local.x, local.z)), -0.12, 0.9), Math.atan2(local.x, local.z), 0);
  turret.updateMatrixWorld(true);
  for (const { o, c } of shadows) { c.matrixWorld.copy(o.matrixWorld); for (let i = 0; i < 3; i++) c.matrixWorld.elements[12 + i] += toSun.getComponent(i); }
}
