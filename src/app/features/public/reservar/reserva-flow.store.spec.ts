import { TestBed } from '@angular/core/testing';
import { Servicio } from '../../../core/models';
import { ReservaFlowStore } from './reserva-flow.store';

const MASAJE: Servicio = { id: 1, nombre: 'Masaje', descripcion: '', duracionMinutos: 60, precio: 30000, activo: true };
const FACIAL: Servicio = { ...MASAJE, id: 2, nombre: 'Facial' };
const HORARIO = { inicio: '2026-12-02T10:00:00-03:00', fin: '2026-12-02T11:00:00-03:00' };
const CLIENTE = { nombre: 'Ana Pérez', email: 'ana@correo.cl', telefono: '+56912345678' };

describe('ReservaFlowStore', () => {
  beforeEach(() => sessionStorage.clear());

  it('queda listo para pagar con servicio, horario, cliente y método', () => {
    const store = TestBed.inject(ReservaFlowStore);
    store.iniciar(MASAJE);
    store.seleccionarFecha('2026-12-02');
    store.seleccionarHorario(HORARIO);
    store.guardarCliente(CLIENTE);
    expect(store.listoParaPagar()).toBe(false);
    store.seleccionarMetodo('WEBPAY');
    expect(store.listoParaPagar()).toBe(true);
  });

  it('cambiar de fecha descarta el horario elegido', () => {
    const store = TestBed.inject(ReservaFlowStore);
    store.iniciar(MASAJE);
    store.seleccionarFecha('2026-12-02');
    store.seleccionarHorario(HORARIO);
    store.seleccionarFecha('2026-12-03');
    expect(store.horario()).toBeNull();
  });

  it('cambiar de servicio descarta fecha y horario pero recuerda al cliente', () => {
    const store = TestBed.inject(ReservaFlowStore);
    store.iniciar(MASAJE);
    store.seleccionarFecha('2026-12-02');
    store.seleccionarHorario(HORARIO);
    store.guardarCliente(CLIENTE);
    store.iniciar(FACIAL);
    expect(store.fecha()).toBeNull();
    expect(store.horario()).toBeNull();
    expect(store.cliente()).toEqual(CLIENTE);
  });

  it('persiste en sessionStorage y se restaura en una nueva instancia', () => {
    TestBed.inject(ReservaFlowStore).iniciar(MASAJE);
    TestBed.inject(ReservaFlowStore).guardarCliente(CLIENTE);
    TestBed.resetTestingModule();
    const restaurado = TestBed.inject(ReservaFlowStore);
    expect(restaurado.servicio()?.id).toBe(1);
    expect(restaurado.cliente()).toEqual(CLIENTE);
  });
});
