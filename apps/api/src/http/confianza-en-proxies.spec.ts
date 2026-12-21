import 'reflect-metadata';
import { Controller, Get, INestApplication, Module, Req } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request } from 'express';
import request from 'supertest';
import { confianzaEnProxies, esSubredValida } from './confianza-en-proxies';

@Controller()
class IpController {
  @Get('ip')
  ip(@Req() req: Request) {
    return { ip: req.ip };
  }
}

@Module({ controllers: [IpController] })
class IpModule {}

describe('confianza en los intermediarios (app web detrás del reenvío)', () => {
  const abiertas: INestApplication[] = [];
  afterAll(async () => {
    await Promise.all(abiertas.map((a) => a.close()));
  });

  /** La IP que ve la API, con la misma regla que `bootstrap.ts`. */
  async function appQueMuestraLaIp(saltos: number, subredes: readonly string[]) {
    const app = await NestFactory.create<NestExpressApplication>(IpModule, { logger: false });
    app.set('trust proxy', confianzaEnProxies(saltos, subredes));
    await app.init();
    abiertas.push(app);
    return app.getHttpServer();
  }

  it('sin subredes, queda el número de saltos de siempre', () => {
    expect(confianzaEnProxies(1, [])).toBe(1);
  });

  it('cree al reenvío cuando su dirección está en las subredes', () => {
    // La conexión llega desde 127.0.0.1 (el balanceador, salto 0); el reenvío es 10.1.2.3 y la persona, 203.0.113.7.
    const confia = confianzaEnProxies(1, ['10.0.0.0/8']);
    expect(typeof confia).toBe('function');
    const f = confia as (d: string, s: number) => boolean;
    expect(f('127.0.0.1', 0)).toBe(true);
    expect(f('10.1.2.3', 1)).toBe(true);
    expect(f('::ffff:10.1.2.3', 1)).toBe(true);
    expect(f('203.0.113.7', 1)).toBe(false);
    expect(f('no-es-una-ip', 1)).toBe(false);
  });

  it('detrás del reenvío, la API ve a la persona', async () => {
    const res = await request(await appQueMuestraLaIp(1, ['10.0.0.0/8'])).get('/ip').set('X-Forwarded-For', '203.0.113.7, 10.1.2.3');
    expect(res.body.ip).toBe('203.0.113.7');
  });

  it('sin la subred, la API ve al reenvío (lo que pasaría sin configurarla)', async () => {
    const res = await request(await appQueMuestraLaIp(1, [])).get('/ip').set('X-Forwarded-For', '203.0.113.7, 10.1.2.3');
    expect(res.body.ip).toBe('10.1.2.3');
  });

  it('quien escribe X-Forwarded-For a mano no consigue otra IP', async () => {
    // Pedido directo: la persona (198.51.100.9) inventa una cadena; el balanceador agrega su IP real al final.
    const res = await request(await appQueMuestraLaIp(1, ['10.0.0.0/8'])).get('/ip').set('X-Forwarded-For', '1.2.3.4, 10.9.9.9, 198.51.100.9');
    expect(res.body.ip).toBe('198.51.100.9');
  });

  it.each([
    ['10.0.0.0/8', true],
    ['203.0.113.7', true],
    ['2001:db8::/32', true],
    ['10.0.0.0/33', false],
    ['2001:db8::/129', false],
    ['10.0.0/8', false],
    ['*', false],
    ['10.0.0.0/8/1', false],
  ])('esSubredValida(%p) = %p', (texto, esperado) => {
    expect(esSubredValida(texto)).toBe(esperado);
  });
});
