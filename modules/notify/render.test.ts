/** Payload -> Graph /messages body shapes (F9 buttons, F10 list, F11 CTA URL, F15 Flow, §8.7 template). */
import { describe, expect, it } from 'vitest';
import { prependToBody, renderGraphBody } from './render.js';

const media = (k: string) => `https://cdn.example.test/${k}`;

describe('renderGraphBody', () => {
  it('text', () => {
    expect(renderGraphBody({ kind: 'text', body: 'Hi' }, media)).toEqual({ type: 'text', text: { body: 'Hi', preview_url: false } });
  });

  it('image by key, media id or link', () => {
    expect(renderGraphBody({ kind: 'image', imageKey: 'a/b.jpg', caption: 'c' }, media)).toEqual({ type: 'image', image: { link: 'https://cdn.example.test/a/b.jpg', caption: 'c' } });
    expect(renderGraphBody({ kind: 'image', mediaId: '123' }, media)).toEqual({ type: 'image', image: { id: '123' } });
  });

  it('reply buttons with an image header (the product card shape, §8.3 rule 2)', () => {
    const b = renderGraphBody(
      {
        kind: 'buttons',
        header: { type: 'image', imageKey: 'p12.jpg' },
        body: '*Ankara Gown* · ₦15,000',
        buttons: [
          { id: 'var:AMK-P12:V1', title: 'S' },
          { id: 'var:AMK-P12:V2', title: 'M' },
        ],
      },
      media,
    );
    expect(b).toEqual({
      type: 'interactive',
      interactive: {
        type: 'button',
        header: { type: 'image', image: { link: 'https://cdn.example.test/p12.jpg' } },
        body: { text: '*Ankara Gown* · ₦15,000' },
        action: {
          buttons: [
            { type: 'reply', reply: { id: 'var:AMK-P12:V1', title: 'S' } },
            { type: 'reply', reply: { id: 'var:AMK-P12:V2', title: 'M' } },
          ],
        },
      },
    });
  });

  it('list (text header only)', () => {
    const b = renderGraphBody(
      { kind: 'list', header: 'Amaka Styles', body: '12 items', buttonText: 'See items', sections: [{ rows: [{ id: 'prd:view:AMK-P12', title: 'Ankara Gown', description: '₦15,000' }] }] },
      media,
    );
    expect(b).toEqual({
      type: 'interactive',
      interactive: {
        type: 'list',
        header: { type: 'text', text: 'Amaka Styles' },
        body: { text: '12 items' },
        action: { button: 'See items', sections: [{ rows: [{ id: 'prd:view:AMK-P12', title: 'Ankara Gown', description: '₦15,000' }] }] },
      },
    });
  });

  it('CTA URL', () => {
    expect(renderGraphBody({ kind: 'cta_url', body: 'Chat', buttonText: 'Chat with seller', url: 'https://wa.me/2348030000001' }, media)).toEqual({
      type: 'interactive',
      interactive: { type: 'cta_url', body: { text: 'Chat' }, action: { name: 'cta_url', parameters: { display_text: 'Chat with seller', url: 'https://wa.me/2348030000001' } } },
    });
  });

  it('Flow (navigate with initial data)', () => {
    const b = renderGraphBody({ kind: 'flow', body: 'Almost done!', cta: 'Add delivery details', flowId: '999', flowToken: 'chk:KT-4821', screen: 'DELIVERY', data: { name: 'Tunde' } }, media);
    expect(b).toMatchObject({
      type: 'interactive',
      interactive: {
        type: 'flow',
        action: {
          name: 'flow',
          parameters: { flow_token: 'chk:KT-4821', flow_id: '999', flow_cta: 'Add delivery details', flow_action: 'navigate', flow_action_payload: { screen: 'DELIVERY', data: { name: 'Tunde' } } },
        },
      },
    });
  });

  it('template', () => {
    expect(renderGraphBody({ kind: 'template', name: 'seller_new_order', language: 'en', components: [] }, media)).toEqual({
      type: 'template',
      template: { name: 'seller_new_order', language: { code: 'en' }, components: [] },
    });
  });

  it('prependToBody adds a first line; templates cannot be prefixed', () => {
    expect(prependToBody({ kind: 'text', body: 'Hi' }, 'While you were away:')).toEqual({ kind: 'text', body: 'While you were away:\nHi' });
    expect(prependToBody({ kind: 'template', name: 'x', language: 'en', components: [] }, 'p')).toBeNull();
  });
});
