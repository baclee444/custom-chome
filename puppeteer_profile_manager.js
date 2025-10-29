import puppeteer from "puppeteer-extra";
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { generateRandomProfileConfig } from "./main.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const chromeExecutablePath =
  "C:\\Users\\Admin\\.gemlogin\\browser\\140\\Chrome-bin\\chrome.exe";

const pathToExtension =
  "C:/my-extensions/[Mod Tunnel Host] Dongdangkhoi - omocaptcha-chrome_v1.2.9";

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function applySpoofing(page, cfg) {
  if (cfg.userAgent) {
    await page.setUserAgent(cfg.userAgent);
  }
  if (cfg.viewport) {
    await page.setViewport(cfg.viewport);
  }
  if (cfg.acceptLanguage) {
    await page.setExtraHTTPHeaders({ "Accept-Language": cfg.acceptLanguage });
  }
  if (cfg.timezone) {
    try {
      await page.emulateTimezone(cfg.timezone);
    } catch (e) {
      console.warn(`[Launch] Không thể set timezone: ${e.message}`);
    }
  }
}

async function launchCleanBrowser(profileId) {
  console.log(`[Launch] Đang khởi chạy luồng ${profileId}...`);

  await fs.mkdir(path.resolve(__dirname, "MyProfiles"), { recursive: true });

  // 2. Tạo config NHẤT QUÁN
  const cfg = await generateRandomProfileConfig(profileId, 0, 1);
  await fs.mkdir(cfg.profilePath, { recursive: true });

  console.log(`[Launch] Dùng profile: ${cfg.profilePath}`);
  console.log(
    `[Launch] Persona: UA=${cfg.userAgent?.slice(0, 45) || ""}... / Lang=${
      cfg.acceptLanguage
    } / TZ=${cfg.timezone}`
  );

  const browser = await puppeteer.launch({
    executablePath: chromeExecutablePath,
    headless: false,
    args: [
      `--user-data-dir=${cfg.profilePath}`, // (Điểm 4)
      `--disable-extensions-except=${pathToExtension}`,
      `--load-extension=${pathToExtension}`,
      `--app=about:blank`,
      `--window-size=${cfg.viewport.width},${cfg.viewport.height}`, // (Điểm 3)
      `--lang=${cfg.acceptLanguage.split(",")[0]}`, // (Điểm 2)
      // (Điểm 6) Cờ WebRTC (Giữ của bạn)
      "--force-webrtc-ip-handling-policy=default_public_interface_only",
      "--webrtc-ip-handling-policy=default_public_interface_only",
      // Tắt các thanh thông báo có thể làm lộ
      "--disable-infobars",
    ],
    // Tắt cờ tự động hóa (Stealth plugin cũng làm, nhưng cẩn thận vẫn hơn)
    ignoreDefaultArgs: ["--enable-automation"],
  });

  const pages = await browser.pages();
  const page = pages[0];

  // 3. TIÊM SPOOFING (Rất quan trọng)
  await applySpoofing(page, cfg);

  console.log(`[Launch] Khởi chạy ${profileId} thành công.`);

  // 4. Trả về các đối tượng để điều khiển
  return { browser, page, cfg };
}

const main = async () => {
  // Đây là cách bạn sử dụng hàm mới.
  // Bạn phải tự quản lý việc đóng (close) và dọn dẹp (cleanup).

  let browser;
  let cfg;
  const profileId = "MyMainTask-A";

  try {
    // 1. Gọi hàm launcher
    const {
      browser: launchedBrowser,
      page,
      cfg: launchedConfig,
    } = await launchCleanBrowser(profileId);

    // Gán vào biến bên ngoài để khối finally có thể dọn dẹp
    browser = launchedBrowser;
    cfg = launchedConfig;

    // 2. Bây giờ bạn có toàn quyền điều khiển `page` và `browser`
    console.log(`[Main] Đã nhận trình duyệt. Bắt đầu điều khiển...`);
    console.log(`[Main] Đang đi đến Google...`);
    await page.goto("https://www.google.com/");
    await delay(3000);

    console.log(`[Main] Đang tìm kiếm...`);
    await page.type("textarea[name='q']", "Puppeteer-extra là gì?", {
      delay: 50,
    });
    await page.keyboard.press("Enter");
    await delay(1000);

    // 3. (Tự kiểm tra) Chuyển đến trang fingerprint
    console.log(`[Main] Đang kiểm tra fingerprint...`);
    await page.goto("https://amiunique.org/fp");

    console.log(`[Main] Chờ 10 giây để xem. Sau đó sẽ tự đóng.`);
    await delay(10000);
  } catch (err) {
    console.error(`[Main] Gặp lỗi trong quá trình điều khiển:`, err.message);
  } finally {
    // 4. Luôn luôn đóng và dọn dẹp trong khối finally
    if (browser) {
      console.log(`[Main] Đang đóng trình duyệt ${profileId}...`);
      await browser.close();
    }
    if (cfg && cfg.profilePath) {
      try {
        await fs.rm(cfg.profilePath, { recursive: true, force: true });
        console.log(`[Main] Đã xóa profile: ${cfg.profilePath}`);
      } catch (e) {
        console.error(`[Main] Lỗi khi xóa profile:`, e.message);
      }
    }
  }
};

main().catch(console.error);
