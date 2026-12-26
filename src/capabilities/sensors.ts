import {
  Accelerometer,
  Barometer,
  Gyroscope,
  LightSensor,
  Magnetometer,
  Pedometer,
} from 'expo-sensors';
import type { CapabilityRegistry } from './capabilityRegistry';

type Subscription = { remove: () => void };
type SensorModule<T extends Record<string, number>> = {
  isAvailableAsync: () => Promise<boolean>;
  setUpdateInterval: (intervalMs: number) => void;
  addListener: (listener: (event: T) => void) => Subscription;
};

async function readSensorOnce<T extends Record<string, number>>(
  sensor: SensorModule<T>,
  label: string
): Promise<T> {
  const available = await sensor.isAvailableAsync();
  if (!available) {
    throw new Error(`${label} non disponibile su questo dispositivo`);
  }
  sensor.setUpdateInterval(250);
  return new Promise((resolve, reject) => {
    let done = false;
    let sub: Subscription | null = null;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      sub?.remove();
      reject(new Error(`${label}: nessun dato ricevuto`));
    }, 1500);

    sub = sensor.addListener((event) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      sub?.remove();
      resolve(event);
    });
  });
}

export function createSensorsCapability(registry: CapabilityRegistry) {
  let counter: Subscription | null = null;
  let total = 0;
  let given = 0;
  return {
    async getSteps() {
      if (!counter) {
        if (!(await Pedometer.isAvailableAsync())) throw new Error('Contapassi non disponibile su questo dispositivo');
        const perm = await Pedometer.requestPermissionsAsync();
        if (!perm.granted) throw new Error('Permesso attività fisica negato');
        // Il sistema può contare più chiamate mentre aspetta il permesso: basta un solo ascolto.
        if (!counter) {
          total = given = 0;
          counter = Pedometer.watchStepCount((e) => { total = e.steps; });
          registry.register('steps', () => { counter?.remove(); counter = null; });
        }
      }
      const steps = Math.max(0, total - given);
      given = total;
      return { steps };
    },
    getAccelerometer: () => readSensorOnce(Accelerometer, 'Accelerometro'),
    getGyroscope: () => readSensorOnce(Gyroscope, 'Giroscopio'),
    getMagnetometer: () => readSensorOnce(Magnetometer, 'Magnetometro'),
    getBarometer: () => readSensorOnce(Barometer, 'Barometro'),
    getLight: () => readSensorOnce(LightSensor, 'Sensore luce'),
  };
}
