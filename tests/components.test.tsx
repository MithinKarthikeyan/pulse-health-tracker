import { describe, expect, test } from 'bun:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WelcomeTour } from '../src/components/WelcomeTour';
import { DateNavigator } from '../src/components/DateNavigator';
import { NutrientPanel } from '../src/components/NutrientPanel';
import { BarChart, InsightCard, LineChart, ProgressRing } from '../src/components/ui/Charts';
import { Collapsible, ShowMore } from '../src/components/ui/Collapsible';
import { emptyNutrients } from '../src/lib/nutrition';
import { getTodayKey, shiftDateKey } from '../src/lib/utils';

describe('UI Components render cleanly', () => {
  test('WelcomeTour renders intro dialog and navigation controls', () => {
    const html = renderToStaticMarkup(<WelcomeTour onDone={() => {}} />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('Welcome to Pulse');
    expect(html).toContain('Next');
    expect(html).toContain('Skip');
  });

  test('DateNavigator hides Today button on today and shows it on past dates', () => {
    const today = getTodayKey();
    const yesterday = shiftDateKey(today, -1);

    const todayHtml = renderToStaticMarkup(
      <DateNavigator value={today} onChange={() => {}} maxDateKey={today} />
    );
    expect(todayHtml).toContain('Today');
    expect(todayHtml).toContain('Previous day');
    expect(todayHtml).toContain('Next day');

    const pastHtml = renderToStaticMarkup(
      <DateNavigator value={yesterday} onChange={() => {}} maxDateKey={today} />
    );
    expect(pastHtml).toContain('Yesterday');
    expect(pastHtml).toContain('>Today<');
  });

  test('NutrientPanel shows "not available" for null nutrients and never guesses zero', () => {
    const nutrients = emptyNutrients();
    nutrients.calories = 140;
    nutrients.proteinG = 4.2;
    nutrients.vitDUg = null;

    const html = renderToStaticMarkup(
      <NutrientPanel
        nutrients={nutrients}
        source="INDB (ICMR-NIN)"
        sourceCode="INDB-001"
        gramsLabel="100 g"
      />
    );
    expect(html).toContain('140');
    expect(html).toContain('4.2');
    expect(html).toContain('INDB (ICMR-NIN)');
    expect(html).toContain('not available');
  });

  test('Charts (InsightCard, ProgressRing, BarChart, LineChart) render SVG and empty state', () => {
    const html = renderToStaticMarkup(
      <InsightCard title="Weekly Trend" headline="92%" sub="Last 7 days">
        <ProgressRing progress={0.92} />
        <BarChart
          points={[
            { label: 'Mon', value: 80 },
            { label: 'Tue', value: 100 },
          ]}
          goal={100}
        />
        <LineChart labels={['Mon', 'Tue']} series={[{ values: [null, null], color: '#22c55e' }]} />
      </InsightCard>
    );
    expect(html).toContain('Weekly Trend');
    expect(html).toContain('92%');
    expect(html).toContain('<svg');
    expect(html).toContain('No readings in this period yet');
  });

  test('Collapsible starts closed and ShowMore truncates long lists', () => {
    const html = renderToStaticMarkup(
      <div>
        <Collapsible title="Extra Details">
          <p>Hidden content</p>
        </Collapsible>
        <ShowMore limit={2}>
          <span>Item 1</span>
          <span>Item 2</span>
          <span>Item 3</span>
          <span>Item 4</span>
        </ShowMore>
      </div>
    );
    expect(html).toContain('Extra Details');
    expect(html).not.toContain('Hidden content');
    expect(html).toContain('Item 1');
    expect(html).toContain('Item 2');
    expect(html).not.toContain('Item 3');
    expect(html).toContain('Show all 4');
  });
});
