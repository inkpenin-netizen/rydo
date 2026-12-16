import assert from 'node:assert/strict';
import test from 'node:test';
import { publicBase } from '../src/delivery/config.js';

test('delivery links use Render public URL when no override is configured', () => {
  const oldDelivery = process.env.DELIVERY_PUBLIC_URL;
  const oldRender = process.env.RENDER_EXTERNAL_URL;
  try {
    delete process.env.DELIVERY_PUBLIC_URL;
    process.env.RENDER_EXTERNAL_URL = 'https://rydo-k9sq.onrender.com';
    assert.equal(publicBase(), 'https://rydo-k9sq.onrender.com');
    process.env.DELIVERY_PUBLIC_URL = 'https://api.example.com/';
    assert.equal(publicBase(), 'https://api.example.com');
  } finally {
    if (oldDelivery === undefined) delete process.env.DELIVERY_PUBLIC_URL;
    else process.env.DELIVERY_PUBLIC_URL = oldDelivery;
    if (oldRender === undefined) delete process.env.RENDER_EXTERNAL_URL;
    else process.env.RENDER_EXTERNAL_URL = oldRender;
  }
});
