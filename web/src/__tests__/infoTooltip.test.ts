// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HelpIconTooltip, InfoTooltip } from '../components/InfoTooltip';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function getTooltip(container: HTMLElement): HTMLElement | null {
  return container.querySelector('[role="tooltip"]');
}

function getWrapper(container: HTMLElement): HTMLElement {
  const el = container.firstElementChild as HTMLElement | null;
  if (!el) throw new Error('Expected tooltip wrapper element');
  return el;
}

describe('InfoTooltip', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('shows tooltip on hover of wrapped <select> and hides immediately on mouseDown', () => {
    act(() => {
      root.render(
        React.createElement(InfoTooltip, {
          title: 'Kategorie',
          body: 'Beschreibung',
          children: React.createElement(
            'select',
            { 'aria-label': 'Kategorie', defaultValue: 'a' },
            React.createElement('option', { value: 'a' }, 'Orbs'),
            React.createElement('option', { value: 'b' }, 'Omens')
          ),
        })
      );
    });

    expect(getTooltip(container)).toBeNull();

    const wrapper = getWrapper(container);
    const select = container.querySelector('select')!;

    act(() => {
      wrapper.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(getTooltip(container)).not.toBeNull();

    act(() => {
      select.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(getTooltip(container)).toBeNull();
  });

  it('keeps tooltip hidden on subsequent focus and change after mouseDown', () => {
    act(() => {
      root.render(
        React.createElement(InfoTooltip, {
          title: 'Kategorie',
          body: 'Beschreibung',
          children: React.createElement(
            'select',
            { 'aria-label': 'Kategorie', defaultValue: 'a' },
            React.createElement('option', { value: 'a' }, 'Orbs'),
            React.createElement('option', { value: 'b' }, 'Omens')
          ),
        })
      );
    });

    const wrapper = getWrapper(container);
    const select = container.querySelector('select')!;

    act(() => {
      wrapper.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(getTooltip(container)).not.toBeNull();

    act(() => {
      select.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      select.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    });
    expect(getTooltip(container)).toBeNull();

    act(() => {
      select.value = 'b';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(getTooltip(container)).toBeNull();
  });

  it('shows tooltip again after mouseLeave and mouseEnter', () => {
    act(() => {
      root.render(
        React.createElement(InfoTooltip, {
          title: 'Kategorie',
          body: 'Beschreibung',
          children: React.createElement(
            'select',
            { 'aria-label': 'Kategorie', defaultValue: 'a' },
            React.createElement('option', { value: 'a' }, 'Orbs')
          ),
        })
      );
    });

    const wrapper = getWrapper(container);
    const select = container.querySelector('select')!;

    act(() => {
      wrapper.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      select.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    });
    expect(getTooltip(container)).toBeNull();

    act(() => {
      wrapper.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
    });
    act(() => {
      wrapper.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(getTooltip(container)).not.toBeNull();
  });

  it('hides tooltip on Escape and <select> dropdown keyboard triggers (ArrowDown, Space)', () => {
    act(() => {
      root.render(
        React.createElement(InfoTooltip, {
          title: 'Kategorie',
          body: 'Beschreibung',
          children: React.createElement(
            'select',
            { 'aria-label': 'Kategorie', defaultValue: 'a' },
            React.createElement('option', { value: 'a' }, 'Orbs')
          ),
        })
      );
    });

    const wrapper = getWrapper(container);
    const select = container.querySelector('select')!;

    // Escape
    act(() => {
      wrapper.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(getTooltip(container)).not.toBeNull();
    act(() => {
      select.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(getTooltip(container)).toBeNull();

    // ArrowDown
    act(() => {
      wrapper.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
      wrapper.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(getTooltip(container)).not.toBeNull();
    act(() => {
      select.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(getTooltip(container)).toBeNull();

    // Space
    act(() => {
      wrapper.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
      wrapper.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(getTooltip(container)).not.toBeNull();
    act(() => {
      select.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    });
    expect(getTooltip(container)).toBeNull();
  });

  it('suppresses tooltip when disabled is true', () => {
    act(() => {
      root.render(
        React.createElement(InfoTooltip, {
          title: 'Companion',
          body: 'Beschreibung',
          disabled: true,
          children: React.createElement('button', { type: 'button' }, 'Companion'),
        })
      );
    });

    const wrapper = getWrapper(container);
    act(() => {
      wrapper.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(getTooltip(container)).toBeNull();
  });

  it('keeps HelpIconTooltip visible when clicked (hideOnInteract={false})', () => {
    act(() => {
      root.render(
        React.createElement(HelpIconTooltip, {
          title: 'Prefixes',
          body: 'Maximal 3 Prefixes.',
        })
      );
    });

    const wrapper = getWrapper(container);
    const button = container.querySelector('button')!;

    act(() => {
      wrapper.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(getTooltip(container)).not.toBeNull();

    act(() => {
      button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      button.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(getTooltip(container)).not.toBeNull();

    act(() => {
      button.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    });
    expect(getTooltip(container)).toBeNull();
  });
});
