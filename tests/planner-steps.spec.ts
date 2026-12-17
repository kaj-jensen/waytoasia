import {test,expect} from '@playwright/test';

test('mobile designer validates dates and retains the brief between steps',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/en/trip-planner/');
 await page.getByRole('button',{name:'No thanks',exact:true}).click();
 await page.getByRole('button',{name:'Thailand · Food & local culture',exact:true}).click();
 await page.getByLabel('Other countries or regions in Asia').fill('A quiet finish in Koh Yao Noi');
 const next=page.locator('.trip-planner button[type="submit"]');
 await next.click();
 await expect(page.locator('[data-planner-step="1"]')).toBeVisible();
 await next.click();
 await expect(page.locator('[data-planner-step="1"]')).toBeVisible();
 await expect(page.getByLabel('Outbound date')).toBeFocused();
 await page.getByLabel('Outbound date').fill('2027-03-10');
 await page.getByLabel('Return date').fill('2027-03-23');
 await expect(page.locator('.trip-planner output')).toHaveText('14');
 await page.getByLabel('Departure airport or city').fill('Copenhagen');
 await next.click();
 await expect(page.getByLabel('Food & local culture')).toBeChecked();
 await expect(page.getByLabel('History & heritage')).toBeChecked();
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await expect(page.getByLabel('Return date')).toHaveValue('2027-03-23');
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await expect(page.getByLabel('Thailand',{exact:true})).toBeChecked();
 await expect(page.getByLabel('Other countries or regions in Asia')).toHaveValue('A quiet finish in Koh Yao Noi');
 const bounds=await page.locator('.trip-planner').evaluate(node=>({width:node.clientWidth,scroll:node.scrollWidth}));
 expect(bounds.scroll).toBeLessThanOrEqual(bounds.width);
});

test('mobile consent stays compact and leaves the call to action above it',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/en/thailand/tours/jungle-to-andaman/');
 const banner=page.locator('[data-analytics-consent]');
 await expect(banner).toBeVisible();
 expect((await banner.boundingBox())!.height).toBeLessThan(160);
 await expect(page.locator('script[data-google-analytics]')).toHaveCount(0);
 const action=page.locator('.booking-card .button');
 await action.scrollIntoViewIfNeeded();
 const buttonBounds=(await action.boundingBox())!;
 expect(buttonBounds.y+buttonBounds.height).toBeLessThanOrEqual((await banner.boundingBox())!.y);
 await page.getByRole('button',{name:'No thanks',exact:true}).click();
 await expect(banner).toBeHidden();
 await expect(page.locator('script[data-google-analytics]')).toHaveCount(0);
 expect(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--analytics-consent-height'))).toBe('0px');
});
