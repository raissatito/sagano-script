import { chromium } from 'playwright';
import type { Page } from 'playwright';
import path from 'node:path';

const chooseWindowSeat = async (page: Page, isEven: boolean) => {
    const groups = page.locator('div[class^="_group_"]');
    const groupCount = await groups.count();

    let initalGroupIndex = isEven ? 1 : 0;

    // logic priority -> sesimple target window seat. kalo ada, pilih juga sebelahnya
    for (let i = initalGroupIndex; i < groupCount; i+=2) {
        console.log(`checking group ${i+1}`);

        const group = groups.nth(i);   
        const seats = group.locator('button[class^="_seatInner_"]');

        if (await seats.nth(0).isEnabled())  {
            console.log(`Got front window seat`);
            await seats.nth(0).click();
            if (await seats.nth(1).isEnabled())  {
                console.log(`Also got adjacent aisle seat`);
                await seats.nth(1).click();
            }
        }

        if (await seats.nth(3).isEnabled())  {
            console.log(`Got back window seat`);
            await seats.nth(3).click();
            if (await seats.nth(2).isEnabled())  {
                console.log(`Also got adjacent aisle seat`);
                await seats.nth(2).click();
            }
        }
    }
}

const chooseAisleSeat = async (page: Page) => {
    const groups = page.locator('div[class^="_group_"]');
    const groupCount = await groups.count();

    for (let i = 0; i < groupCount; i++) {
        console.log(`checking group ${i+1}`);

        const group = groups.nth(i);   
        const seats = group.locator('button[class^="_seatInner_"]');

        if (await seats.nth(1).isEnabled())  {
            console.log(`Got front aisle seat`);
            await seats.nth(1).click();
        }

        if (await seats.nth(2).isEnabled())  {
            console.log(`Got back aisle seat`);
            await seats.nth(2).click();
        }
    }
}

(async () => {
    const date = "2025-11-30";
    const day = "30";
    const month = "November";
    const year = "2025";
    const time = "11:02";
    const person = "7";
    const car_priority = "back"
    const isRightSide = true; // pilih true kalo rute berangkat


    while (true) {
        const response = await fetch("https://ars-backend.triplabo.jp/v2/activity/calendar/en/LINKTIVITY-YRBTL", {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
                "grpc-metadata-supplier": "saganokanko"
            },
        });

        const data = await response.json();
        const dateInfo = data.availabilityCalendar.dailyAvailabilities.find((d: any) => d.date === date);
        if (dateInfo && dateInfo.status === "OK") {
            console.log(`Date ${date} is available! Proceeding to booking page.`);
            break;
        } else {
            console.log(`Date ${date} is not available yet. Checking again in 5 second...`);
        }
        
        await new Promise(resolve => setTimeout(resolve, 5000)); // Wait for 1 second
    }

    // const browser = await chromium.launch({ headless: false });
    // const context = await browser.newContext(); // or launchPersistentContext(profileDir) if you want a profile

    const userDataDir = path.resolve(
    process.env.HOME!,
    'Library/Application Support/Google/Chrome/Default' // macOS default profile path
    );

    const browser = await chromium.launchPersistentContext(userDataDir, {
        channel: 'chrome',       // use your system Chrome
        headless: false,         // show the window
    });
    
    const page = await browser.newPage();
    page.setDefaultTimeout(0);
    page.setDefaultNavigationTimeout(0);

    await page.goto('https://ars-saganokanko.triplabo.jp/activity/en/LINKTIVITY-YRBTL')
    await page.waitForLoadState('networkidle');

    const dateTable = page.locator('div[class^="DateTable_dateTable_"]', {
        hasText: `${month} ${year}`,
    });

    const dayButton = dateTable.locator('button', {
        has: page.locator('span', { hasText: new RegExp(`^${day}$`) }),
    });
    await dayButton.click();

    // GANTI KALO MAU YANG PULANG
    await page.locator('button[class^="PlanPicker_planPicker_"]', {
        hasText: 'Saga Station/Arashiyama Station → Kameoka Station',
    }).click();

    const adultSection = page.locator('div[class^="SelectUnit_amount_"]', {
        hasText: 'Adult (Age 12 & up)',
    });

    const plusbutton = adultSection.locator('button[class^="InputNumber_button_"]');

    for (let i = 0; i < parseInt(person); i++) {
        await plusbutton.nth(1).click();
    }

    await page.getByRole('button', { name: 'Checkout' }).click();

    // await page.goto(`https://file.sagano.linktivity.io/seat/51/down?lang=en&date=${date}&unitsCount=${person}&backUrl=https%3A%2F%2Fars-saganokanko.triplabo.jp%2Factivity%2Fen%2FLINKTIVITY-YRBTL&redirectUrl=https%3A%2F%2Fars-saganokanko.triplabo.jp%2Fbooking%2Fpay&currentStep=station`);
    
    // GANTI KALO MAU YANG PULANG
    const comboboxes = page.locator('div[role="combobox"]');
    await comboboxes.nth(0).click();
    await page.getByRole('button', { name: 'Torokko Saga' }).click();

    // GANTI KALO MAU YANG PULANG
    await comboboxes.nth(1).click();
    await page.getByRole('button', { name: 'Torokko Kameoka' }).click();

    await page.getByRole('button', { name: new RegExp(time) }).click();
    await page.getByRole('button', { name: 'Next' }).click();

    // const [resp] = await Promise.all([
    //     page.waitForResponse(r => r.url().includes('/inventories') && r.status() === 200),
    // ]);

    // const data = await resp.json();
    // console.log(data);

    // prioriteze angka genap
    // angka genap -> ambil order 1. kalo dapet lanjut ambil order 0
    // else lanjut order 3. kalo dapet lanjut order 2

    // kalo angka ganjil, order 0 dan 1, 2 dan 3

    await page.waitForLoadState('networkidle');

    await page.locator('button[class^="_carriageContainer_"]').first().waitFor();
    const buttons = page.locator('button[class^="_carriageContainer_"]');
    // const buttons = page.locator('div._carriageContent_h139u_1 button._carriageContainer_h139u_1');
    const count = await buttons.count();
    console.log(`Found ${count} cars`);

    const nextButton = page.locator('button', { hasText: 'Next' });

    while (car_priority === "back") {
        // logic pertama fokus ke sisi kanan
        for (let i = count - 1; i >= 0; i--) {
            console.log(`Checking right side of the car ${i + 1}/${count}`);
            await buttons.nth(i).click();

            await page.locator('div[class^="_car_"]').waitFor();
            await chooseWindowSeat(page, isRightSide);

            if (await nextButton.isEnabled()) {
                break;
            }
        }

        if (await nextButton.isEnabled()) {
            await nextButton.click();
            break;
        }

        // logic kedua yang fokus sisi kiri
        for (let i = count - 1; i >= 0; i--) {
            console.log(`Checking left side of the car ${i + 1}/${count}`);
            await buttons.nth(i).click();

            await page.locator('div[class^="_car_"]').waitFor();
            await chooseWindowSeat(page, !isRightSide);

            if (await nextButton.isEnabled()) {
                break;
            }
        }

        if (await nextButton.isEnabled()) {
            await nextButton.click();
            break;
        }
        // duduk mana aja
        for (let i = count - 1; i >= 0; i--) {
            console.log(`Checking aisle of each car ${i + 1}/${count}`);
            await buttons.nth(i).click();

            await page.locator('div[class^="_car_"]').waitFor();
            await chooseAisleSeat(page);

            if (await nextButton.isEnabled()) {
                break;
            }
        }

        if (await nextButton.isEnabled()) {
            await nextButton.click();
            break;
        }
    }
        
    // } else {
    //     for (let i = 0; i < count; i++) {
    //         console.log(`Checking car ${i + 1}/${count}`);
    //         await buttons.nth(i).click();

    //         await page.locator('div[class^="_car_"]').waitFor();
    //         await chooseWindowSeat(page, isRightSide);

    //         if (await nextButton.isEnabled()) {
    //             break;
    //         }
    //     }

    //     if (await nextButton.isEnabled()) {
    //             nextButton.click();
    //     }

    //     for (let i = count - 1; i >= 0; i--) {
    //         console.log(`Checking car ${i + 1}/${count}`);
    //         await buttons.nth(i).click();

    //         await page.locator('div[class^="_car_"]').waitFor();
    //         await chooseWindowSeat(page, !isRightSide);

    //         if (await nextButton.isEnabled()) {
    //             break;
    //         }
    //     }

    //     if (await nextButton.isEnabled()) {
    //             nextButton.click();
    //     }

    //     for (let i = count - 1; i >= 0; i--) {
    //         console.log(`Checking car ${i + 1}/${count}`);
    //         await buttons.nth(i).click();

    //         await page.locator('div[class^="_car_"]').waitFor();
    //         await chooseAisleSeat(page);

    //         if (await nextButton.isEnabled()) {
    //             break;
    //         }
    //     }

    //     if (await nextButton.isEnabled()) {
    //             nextButton.click();
    //     }
    // }

    await page.getByRole('button', { name: 'Next' }).click();

    await page.waitForLoadState('networkidle');

    await page.locator('button', {
        has: page.locator('span', { hasText: 'Confirm your booking' }),
    }).click();

    await page
    .locator('label[class^="Payment_paymentTerms"] input[type="checkbox"]')
    .check();

    // komen kode bawah kalo mo testing
    await page.getByRole('button', { name: 'To payment' }).click();

    await page.waitForEvent('close', { timeout: 0 });
    // await context.close();
    await browser.close();
})();
