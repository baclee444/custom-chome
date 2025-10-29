// startBrowser.js
import puppeteer from "puppeteer";

/**
 * Khởi động trình duyệt Chrome bằng Puppeteer
 * @param {Object} options - Tùy chọn khởi động
 * @param {string} [options.proxy] - Proxy dạng http://user:pass@host:port
 * @param {string} [options.userAgent] - User-Agent tùy chỉnh
 * @param {string} [options.startupUrl] - URL mở khi khởi động
 * @param {string} [options.windowSize] - Kích thước cửa sổ (vd: "1280,720")
 * @param {string} [options.windowPosition] - Vị trí cửa sổ (vd: "100,50")
 * @param {boolean} [options.headless=false] - Có ẩn trình duyệt không
 */
export async function startBrowser(options = {}) {
  const {
    proxy,
    userAgent,
    startupUrl = "https://google.com",
    windowSize = "1280,720",
    windowPosition = "0,0",
    headless = false,
  } = options;

  const args = [
    `--window-size=${windowSize}`,
    `--window-position=${windowPosition}`,
    "--no-sandbox",
    "--disable-setuid-sandbox",
  ];

  if (proxy) {
    args.push(`--proxy-server=${proxy}`);
  }

  const browser = await puppeteer.launch({
    headless,
    defaultViewport: null,
    args,
  });

  const page = await browser.newPage();

  if (userAgent) {
    await page.setUserAgent(userAgent);
  }

  // Mở trang khởi động
  await page.goto(startupUrl, { waitUntil: "networkidle2" });

  console.log("✅ Browser started successfully!");
  console.log(`🌐 Opened URL: ${startupUrl}`);

  return { browser, page };
}
