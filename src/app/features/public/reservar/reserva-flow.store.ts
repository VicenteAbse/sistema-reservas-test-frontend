import { computed, Injectable, signal } from '@angular/core';
import { Cliente, HorarioDisponible, MetodoPago, Servicio } from '../../../core/models';

const CLAVE_STORAGE = 'estudio-calma.flujo-reserva';

export interface EstadoFlujoReserva {
  servicio: Servicio | null;
  fecha: string | null;
  horario: HorarioDisponible | null;
  cliente: Cliente | null;
  metodo: MetodoPago | null;
}

const VACIO: EstadoFlujoReserva = { servicio: null, fecha: null, horario: null, cliente: null, metodo: null };

/**
 * Estado del asistente de reserva (servicio → fecha/hora → datos → pago).
 * Basado en signals y persistido en sessionStorage, así recargar la página no borra lo avanzado.
 */
@Injectable({ providedIn: 'root' })
export class ReservaFlowStore {
  private readonly estado = signal<EstadoFlujoReserva>(leer());

  readonly servicio = computed(() => this.estado().servicio);
  readonly fecha = computed(() => this.estado().fecha);
  readonly horario = computed(() => this.estado().horario);
  readonly cliente = computed(() => this.estado().cliente);
  readonly metodo = computed(() => this.estado().metodo);

  readonly horarioElegido = computed(() => this.horario() !== null);
  readonly datosCompletos = computed(() => this.cliente() !== null);
  readonly listoParaPagar = computed(
    () => this.servicio() !== null && this.horario() !== null && this.cliente() !== null && this.metodo() !== null,
  );

  /** Comienza (o retoma) el flujo para un servicio. Si es otro servicio, descarta fecha y horario. */
  iniciar(servicio: Servicio): void {
    const actual = this.estado();
    if (actual.servicio?.id === servicio.id) {
      this.actualizar({ servicio });
    } else {
      // Se conservan los datos del cliente y el método: son útiles si reserva otro servicio.
      this.actualizar({ servicio, fecha: null, horario: null });
    }
  }

  seleccionarFecha(fecha: string | null): void {
    if (fecha !== this.fecha()) {
      this.actualizar({ fecha, horario: null });
    }
  }

  seleccionarHorario(horario: HorarioDisponible | null): void {
    this.actualizar({ horario });
  }

  guardarCliente(cliente: Cliente): void {
    this.actualizar({ cliente });
  }

  seleccionarMetodo(metodo: MetodoPago): void {
    this.actualizar({ metodo });
  }

  /** Tras crear la reserva: se limpia la selección de horario (el cliente y el método se recuerdan). */
  finalizar(): void {
    this.actualizar({ fecha: null, horario: null });
  }

  limpiar(): void {
    this.estado.set(VACIO);
    guardar(VACIO);
  }

  private actualizar(cambios: Partial<EstadoFlujoReserva>): void {
    this.estado.update((e) => ({ ...e, ...cambios }));
    guardar(this.estado());
  }
}

function leer(): EstadoFlujoReserva {
  try {
    const raw = sessionStorage.getItem(CLAVE_STORAGE);
    return raw ? { ...VACIO, ...(JSON.parse(raw) as Partial<EstadoFlujoReserva>) } : VACIO;
  } catch {
    return VACIO;
  }
}

function guardar(estado: EstadoFlujoReserva): void {
  try {
    sessionStorage.setItem(CLAVE_STORAGE, JSON.stringify(estado));
  } catch {
    // Sin storage: el flujo funciona igual, solo no sobrevive a una recarga.
  }
}
