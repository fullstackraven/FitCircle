import { test, expect } from '@playwright/test';
const names = ['Push-ups', 'Squats', 'Synthetic long workout name with UnbrokenExerciseNameForWrapping'];
async function seed(page: import('@playwright/test').Page, many = false) {
  await page.goto('profile');
  await page.evaluate(({names,many}) => {
    const today = new Date();
    const date = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
    localStorage.setItem('workout-tracker-data', JSON.stringify({ workouts:Object.fromEntries(names.slice(0,many?3:2).map((name,i)=>[String(i),{id:String(i),name,color:['green','blue','purple'][i],count:0,dailyGoal:20,setsGoal:4}])),
      routines:{r:{id:'r',name:'Synthetic legs routine',selectedDays:[0,1,2,3,4,5,6],createdAt:date}}, dailyLogs:{},journalEntries:{} }));
    localStorage.setItem('fitcircle_daily_quote', JSON.stringify({text:'Synthetic quiet quote for regression testing',author:'Synthetic author'}));
    localStorage.setItem('fitcircle_quote_date', date);
  },{names,many});
  await page.goto('./');
}
test('mobile Home prioritizes routine/session and preserves colored circular set tracking, undo, hold and editing', async ({page}) => {
  await page.setViewportSize({width:390,height:844}); await seed(page);
  const heading = page.getByRole('heading',{name:"Today's Workout",exact:true});
  const start = page.getByRole('button',{name:'Start Workout Session',exact:true});
  const card = page.getByTestId('home-workout-0');
  const circle = card.getByRole('button',{name:/Record a set/});
  const second = page.getByTestId('home-workout-1');
  const quote = page.getByRole('complementary',{name:'Quote of the Day'});
  await expect(quote).toContainText('Synthetic quiet quote');
  expect((await heading.boundingBox())!.y).toBeLessThan((await start.boundingBox())!.y);
  expect((await start.boundingBox())!.y).toBeLessThan((await circle.boundingBox())!.y);
  const ringBounds = (await circle.boundingBox())!;
  const nameBounds = (await card.getByText(names[0],{exact:true}).boundingBox())!;
  expect(nameBounds.x+nameBounds.width/2).toBeCloseTo(ringBounds.x+ringBounds.width/2,0);
  expect((await circle.boundingBox())!.width).toBe(112); // Compact card ring diameter.
  const primary = await card.locator('svg circle').last().getAttribute('stroke');
  expect(await second.locator('svg circle').last().getAttribute('stroke')).not.toBe(primary);
  const quoteBounds = (await quote.boundingBox())!;
  expect(quoteBounds.y + quoteBounds.height).toBeLessThanOrEqual((await heading.boundingBox())!.y);
  await expect(card).toContainText('0 / 20 reps');
  await circle.click();
  await expect(circle).toHaveAttribute('aria-label',/1 of 4/);
  await card.getByTitle('Undo last set').click(); await expect(circle).toHaveAttribute('aria-label',/0 of 4/);
  await circle.hover(); await page.mouse.down(); await page.waitForTimeout(750); await page.mouse.up();
  await expect.poll(async()=>Number((await circle.getAttribute('aria-label'))!.match(/: (\d+) of/)![1])).toBeGreaterThan(1);
  await page.getByRole('button',{name:`Edit ${names[0]}`,exact:true}).click();
  await expect(page.locator('[data-form-page], [role="dialog"]')).toBeVisible();
  await page.locator('[data-form-page], [role="dialog"]').getByRole('button',{name:'Cancel',exact:true}).click();
  await start.click(); await expect(page.getByTitle('Pause workout')).toBeVisible();
  await page.getByTitle('Pause workout').click(); await expect(page.getByTitle('Resume workout')).toBeVisible();
  await page.getByTitle('Resume workout').click(); await page.getByTitle('Reset without saving').click();
  await expect(start).toBeVisible();
  await quote.getByRole('button',{name:'Refresh quote'}).click();
  await expect(quote).not.toContainText('Synthetic quiet quote');
  await page.locator('.app-content').evaluate(el=>{el.scrollTop=0;});
  await page.evaluate(()=>document.fonts.ready);
});
test('multiple exercises and long names remain reachable on narrow and desktop Home', async ({page})=>{
  for (const width of [320,390,1440]) {
    await page.setViewportSize({width,height:900}); await seed(page,true);
    await expect(page.locator('[data-testid^="home-workout-"]')).toHaveCount(3);
    const last = page.getByTestId('home-workout-2');
    await expect(last.getByText(names[2],{exact:true})).toBeVisible();
    expect(await last.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    const timerCircle = (await page.getByTitle('Open Timer').locator('.rounded-full').boundingBox())!;
    const addCircle = (await page.getByRole('button',{name:'Manage Today’s Session',exact:true}).boundingBox())!;
    expect(addCircle.y).toBe(timerCircle.y);
    expect(addCircle.height).toBe(timerCircle.height);
    expect((await page.getByText('Manage',{exact:true}).boundingBox())!.y).toBe((await page.getByText('Timer',{exact:true}).boundingBox())!.y);
    await page.getByRole('button',{name:'Manage Today’s Session',exact:true}).click();
    await expect(page.locator('[data-form-page], [role="dialog"]')).toBeVisible();
    await page.locator('[data-form-page], [role="dialog"]').getByRole('button',{name:'Cancel',exact:true}).click();
    await page.getByTitle('Open Timer').click(); await expect(page.locator('[data-form-page], [role="dialog"]')).toBeVisible();
    await page.locator('[data-form-page], [role="dialog"]').getByRole('button',{name:'Close',exact:true}).click();
    await page.locator('.app-content').evaluate(el=>{el.scrollTop=el.scrollHeight;});
    const add = (await page.getByRole('button',{name:'Manage Today’s Session',exact:true}).boundingBox())!;
    expect(add.y+add.height).toBeLessThanOrEqual((await page.locator('.dock-nav').boundingBox())!.y);
  }
});

test('Home layout persists edits, an empty selection and restored defaults', async ({ page }) => {
  await page.setViewportSize({width:390,height:844});
  await seed(page);
  const cards = page.locator('.glance-grid article');
  const order = () => cards.evaluateAll(nodes => nodes.map(n => n.getAttribute('data-widget')));
  const click = (name:string) => page.getByRole('button',{name,exact:true}).click();
  const defaults = ['cardio','fasting','meditation','hydration'];
  await expect(cards).toHaveCount(4);
  expect(await order()).toEqual(defaults);
  const customize = page.getByRole('button',{name:'Customize At a Glance'});
  await page.locator('main').evaluate(el=>el.scrollTop=el.scrollHeight);
  await expect.poll(async()=> (await customize.boundingBox())!.y + (await customize.boundingBox())!.height)
    .toBeLessThan((await page.locator('.dock-nav').boundingBox())!.y);
  await customize.click();
  await click('Hide Cardio');
  await click('Add Daily Journal');
  await click('Move Daily Journal up');
  await click('Done');
  await page.reload();
  await expect(cards).toHaveCount(4);
  expect(await order()).toEqual(['fasting','meditation','journal','hydration']);
  await customize.click();
  for(const name of ['Fasting','Meditation','Daily Journal','Hydration']) await click('Hide '+name);
  await click('Done');
  await page.reload();
  await page.locator('.glance').getByRole('button',{name:'Edit'}).click();
  await expect(page.getByText('On Home · 0')).toBeVisible();
  await click('Restore Default Layout');
  await click('Done');
  await expect(cards).toHaveCount(4);
  expect(await order()).toEqual(defaults);
});

test('Home quick adds use the Logs records, saved targets, presets and form return',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('profile');
  await page.evaluate(()=>{
    localStorage.setItem('fitcircle_goal_hydration','80');
    localStorage.setItem('fitcircle_hydration_presets','[6,12,18]');
    localStorage.setItem('fitcircle_appearance','light');
  });
  await page.goto('./');
  const click = (name:string) => page.getByRole('button',{name,exact:true}).click();
  await click('Add 12 oz water');
  await click('Add 10 min walking');
  await click('Add 5 min meditation');
  await expect(page.locator('[data-widget=hydration]')).toContainText('15%');
  expect(await page.evaluate(()=>{
    const read=(key:string)=>JSON.parse(localStorage.getItem('fitcircle_'+key)!);
    const first=(data:any):any=>Object.values(data)[0];
    return [first(read('hydration_data').logs).entries,first(read('cardio_data').dailyLogs).sessions,first(read('meditation_logs').dailyLogs).sessions];
  })).toMatchObject([[{amount:12,liquidType:'Water'}],[{type:'Walking',duration:10}],[{duration:5}]]);
  await click('Log Fast');
  await expect(page).toHaveURL(/fasting\/add/);
  await click('Cancel');
  await click('Hydration');
  await expect(page).toHaveURL(/hydration\?/);
  await expect(page.locator('main')).toContainText('12 oz');
});
