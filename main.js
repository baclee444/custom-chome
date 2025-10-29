import puppeteer from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import AdblockerPlugin from "puppeteer-extra-plugin-adblocker";
import UserPreferencesPlugin from "puppeteer-extra-plugin-user-preferences";
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Áp dụng các plugin
puppeteer.use(StealthPlugin());
puppeteer.use(AdblockerPlugin({ blockTrackers: true }));

puppeteer.use(
  UserPreferencesPlugin({
    userPrefs: {
      "profile.default_content_setting_values.notifications": 2,
      credentials_enable_service: false,
      "profile.password_manager_enabled": false,
    },
  })
);

const PRIMARY_SCREEN_WIDTH = 1920;
const PRIMARY_SCREEN_HEIGHT = 1080;

const LAUNCH_DELAY_MS = 500; // 5 giây
// ------------------------------------------

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const chromeExecutablePath =
  "C:\\Users\\Admin\\.gemlogin\\browser\\140\\Chrome-bin\\chrome.exe";

const pathToExtension =
  "C:/my-extensions/[Mod Tunnel Host] Dongdangkhoi - omocaptcha-chrome_v1.2.9";

function randomChoice(list) {
  return list[Math.floor(Math.random() * list.length)];
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Tạo cấu hình ngẫu nhiên, tạo thư mục profile, và tính toán vị trí/kích thước cửa sổ.
 * @param {string} profileId
 * @param {number} instanceIndex Chỉ số của luồng (bắt đầu từ 0)
 * @param {number} totalInstances Tổng số luồng
 * @returns {Promise<object>} Cấu hình đã tạo
 */
export async function generateRandomProfileConfig(
  profileId,
  instanceIndex,
  totalInstances
) {
  const userAgents = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:124.0) Gecko/20100101 Firefox/124.0",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 Edg/125.0.0.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Safari/605.1.15",
  ];
  const webRTC = [
    "--force-webrtc-ip-handling-policy=default_public_interface_only",
    "--webrtc-ip-handling-policy=default_public_interface_only",
  ];

  const locales = [
    "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
    "en-US,en;q=0.9",
    "ja-JP,ja;q=0.9,en-US;q=0.8,en;q=0.7",
  ];
  const timezones = [
    "Asia/Ho_Chi_Minh",
    "Asia/Bangkok",
    "Asia/Tokyo",
    "America/Los_Angeles",
    "Europe/Berlin",
    "Europe/London",
  ];

  const cols = Math.ceil(Math.sqrt(totalInstances));
  const rows = Math.ceil(totalInstances / cols);

  const baseWidth = Math.floor(PRIMARY_SCREEN_WIDTH / cols);
  const baseHeight = Math.floor(PRIMARY_SCREEN_HEIGHT / rows);

  const colIndex = instanceIndex % cols;
  const rowIndex = Math.floor(instanceIndex / cols);

  const xPos = colIndex * baseWidth;
  const yPos = rowIndex * baseHeight;

  const width = baseWidth - (10 + Math.floor(Math.random() * 20));
  const height = baseHeight - (10 + Math.floor(Math.random() * 20));

  const profileBase = path.resolve(__dirname, "MyProfiles");
  const uniqueName = `Run-${profileId}-${Date.now()}-${Math.floor(
    Math.random() * 100000
  )}`;
  const profilePath = path.join(profileBase, uniqueName);

  await fs.mkdir(profilePath, { recursive: true });

  return {
    userAgent: randomChoice(userAgents),
    acceptLanguage: randomChoice(locales),
    timezone: randomChoice(timezones),
    viewport: { width: Math.max(800, width), height: Math.max(600, height) },
    position: { x: xPos, y: yPos },
    profilePath,
  };
}

async function runInstance(profileId, instanceIndex, totalInstances) {
  console.log(
    `[Luồng ${profileId}] Đang khởi chạy (Luồng ${
      instanceIndex + 1
    }/${totalInstances})`
  );

  let browser;
  let cfg; // Khai báo cfg ở đây để khối finally có thể truy cập
  try {
    cfg = await generateRandomProfileConfig(
      profileId,
      instanceIndex,
      totalInstances
    );
    console.log(`[Luồng ${profileId}] Dùng profile: ${cfg.profilePath}`);
    console.log(
      `[Luồng ${profileId}] Vị trí: {x: ${cfg.position.x}, y: ${cfg.position.y}}, Kích thước: {w: ${cfg.viewport.width}, h: ${cfg.viewport.height}}`
    );

    browser = await puppeteer.launch({
      executablePath: chromeExecutablePath,
      headless: false,
      args: [
        `--user-data-dir=${cfg.profilePath}`,
        `--disable-extensions-except=${pathToExtension}`,
        `--load-extension=${pathToExtension}`,
        `--app=about:blank`,
        `--window-size=${cfg.viewport.width},${cfg.viewport.height}`,
        `--window-position=${cfg.position.x},${cfg.position.y}`,
        `--lang=${cfg.acceptLanguage.split(",")[0]}`,
        `--force-device-scale-factor=0.75`,
        // Giảm rò rỉ IP WebRTC
        "--force-webrtc-ip-handling-policy=default_public_interface_only",
        "--webrtc-ip-handling-policy=default_public_interface_only",
      ],
    });

    const pages = await browser.pages();
    const page = pages[0];

    // Thiết lập fingerprint mềm cho mỗi lần chạy
    await page.setUserAgent(cfg.userAgent);
    await page.setViewport(cfg.viewport);
    await page.setExtraHTTPHeaders({ "Accept-Language": cfg.acceptLanguage });
    try {
      await page.emulateTimezone(cfg.timezone);
    } catch (e) {
      console.warn(`[Luồng ${profileId}] Không thể set timezone: ${e.message}`);
    }

    console.log(`[Luồng ${profileId}] Đang đi đến YouTube...`);
    await page.goto("https://www.Google.com/");

    console.log(`[Luồng ${profileId}] Đã tải trang YouTube.`);

    // Tạm dừng ngắn để xem (có thể xóa)
    console.log(`[Luồng ${profileId}] Chạy tác vụ trong 5 giây...`);
    await new Promise((r) => setTimeout(r, 5000));
  } catch (err) {
    console.error(`[Luồng ${profileId}] Gặp lỗi:`, err.message);
  } finally {
    if (browser) {
      console.log(`[Luồng ${profileId}] Đang đóng trình duyệt...`);
      // await browser.close();
    }

    // if (cfg && cfg.profilePath) {
    //   try {
    //     await fs.rm(cfg.profilePath, { recursive: true, force: true });
    //     console.log(`[Luồng ${profileId}] Đã xóa profile: ${cfg.profilePath}`);
    //   } catch (e) {
    //     console.error(`[Luồng ${profileId}] Lỗi khi xóa profile:`, e.message);
    //   }
    // }
  }
}

const main = async () => {
  const instanceIds = ["A"];
  const totalInstances = instanceIds.length;

  console.log(
    `Chuẩn bị chạy ${totalInstances} luồng (cách nhau ${
      LAUNCH_DELAY_MS / 1000
    } giây)...`
  );

  // Sử dụng vòng lặp for...of để chạy tuần tự
  for (let i = 0; i < instanceIds.length; i++) {
    const id = instanceIds[i];
    const index = i;

    console.log(
      `[Main] Đang khởi chạy luồng ${id} (${index + 1}/${totalInstances})...`
    );
    await runInstance(id, index, totalInstances);
    console.log(`[Main] Đã hoàn thành luồng ${id}.`);

    if (i < totalInstances - 1) {
      console.log(
        `[Main] Chờ ${
          LAUNCH_DELAY_MS / 1000
        } giây trước khi chạy luồng tiếp theo...`
      );
      await delay(LAUNCH_DELAY_MS);
    }
  }

  console.log("Tất cả các luồng đã hoàn thành (chạy tuần tự).");
};

main().catch(console.error);
