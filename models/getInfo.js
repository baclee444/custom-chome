// getInfo.js
import fs from "fs";
import path from "path";
import { startBrowser } from "../models/start-brower.js";

/**
 * MAIN
 * profileUrl optional: nếu truyền vào sẽ điều hướng tới URL đó (ví dụ https://www.tiktok.com/@username)
 * nếu không truyền, hàm sẽ cố gắng sử dụng page hiện tại hoặc tìm link /@ trên trang.
 */
export const delay = (a, b) => {
  if (typeof a !== "number" || Number.isNaN(a) || a < 0) {
    throw new TypeError(`delay: tham số đầu phải là số >= 0 (đã nhận: ${a})`);
  }

  // if only one arg -> exact delay
  if (typeof b === "undefined") {
    const ms = Math.floor(a);
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // two args -> random between a and b
  if (typeof b !== "number" || Number.isNaN(b) || b < 0) {
    throw new TypeError(
      `delay: tham số thứ hai phải là số >= 0 (đã nhận: ${b})`
    );
  }

  // ensure min <= max
  let min = Math.floor(a);
  let max = Math.floor(b);
  if (min > max) {
    [min, max] = [max, min];
  }

  const range = max - min + 1;
  const rand = Math.floor(Math.random() * range) + min; // inclusive
  return new Promise((resolve) => setTimeout(resolve, rand));
};
export function formatCreateTime(epochSeconds) {
  // epochSeconds = số giây (TikTok trả về theo Unix timestamp)
  const date = new Date(epochSeconds * 1000); // đổi sang milliseconds

  return date.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour12: false,
  });
}
// Log helper: log có phân loại (info, success, error)
export const logStep = (msg, type = "info") => {
  const prefix = {
    info: "[INFO]",
    success: "[SUCCESS]",
    error: "[ERROR]",
  };
  console.log(`${prefix[type]} ${msg}`);
};
const getInfo = async (
  page = null,
  browser = null,
  profileUrl = "https://www.tiktok.com/@solai.28",
  sim = "",
  phone = ""
) => {
  try {
    const { browser, page } = await startBrowser();
    if (!browser || !page) {
      throw new Error("Không thể khởi tạo trình duyệt");
    }

    if (profileUrl) {
      await page.goto(profileUrl, {
        waitUntil: "networkidle2",
        timeout: 60000,
      });
    } else {
      const current = page.url();
      console.log(`[getInfo] Trang hiện tại: ${current}`);

      // Nếu đang không ở profile (không chứa '/@'), tìm link /@ trên trang
      if (!/\/@[^/]+/.test(current)) {
        try {
          await delay(3000);

          const foundHref = await page.evaluate(() => {
            const anchors = Array.from(
              document.querySelectorAll('a[href*="/@"]')
            );
            console.log(`Tìm thấy ${anchors.length} link có chứa "/@"`);

            if (!anchors || anchors.length === 0) return null;

            // Tìm anchor mà href path bắt đầu với /@
            const candidate =
              anchors.find((a) => {
                const href = a.getAttribute("href");
                return /^\/@[^\/\?]+\/?$/.test(href);
              }) || anchors[0];

            return candidate ? candidate.href : null;
          });
          if (foundHref) {
            console.log("[getInfo] Tìm thấy profile link:", foundHref);
            await page.goto(foundHref, {
              waitUntil: "networkidle2",
              timeout: 60000,
            });
            await delay(5000);
          } else {
            throw new Error("Không tìm thấy link profile trên trang hiện tại");
          }
        } catch (e) {
          console.warn(
            "[getInfo] Lỗi khi tìm/điều hướng đến profile link:",
            e.message
          );
          throw e;
        }
      } else {
        await delay(3000);
      }
    }

    try {
      // Chờ tối đa 30 giây cho element dữ liệu xuất hiện
      await page.waitForSelector("#__UNIVERSAL_DATA_FOR_REHYDRATION__", {
        timeout: 20000,
      });
    } catch (e) {
      // console.warn(
      //   "[getInfo] Không tìm thấy element dữ liệu sau 30s, thử tiếp..."
      // );
    }

    let retryCount = 0;
    let data = null;

    while (retryCount < 3 && !data) {
      try {
        // Get DOM data
        data = await page.evaluate(() => {
          const el = document.querySelector(
            "#__UNIVERSAL_DATA_FOR_REHYDRATION__"
          );
          if (!el) return null;

          try {
            return JSON.parse(el.textContent);
          } catch (parseError) {
            console.error("Lỗi parse JSON:", parseError);
            return null;
          }
        });
        console.log(
          "[getInfo] Lấy dữ liệu từ DOM:",
          data ? "Thành công" : "Thất bại"
        );
        if (!data) {
          await delay(2000);
          retryCount++;
        }
      } catch (e) {
        console.warn(
          `[getInfo] Lỗi khi lấy dữ liệu (lần ${retryCount + 1}):`,
          e.message
        );
        await delay(2000);
        retryCount++;
      }
    }

    if (!data || !data.__DEFAULT_SCOPE__ || !data.__DEFAULT_SCOPE__["webapp"]) {
      try {
        // const screenshotPath = `debug-${Date.now()}.png`;
        // await page.screenshot({ path: screenshotPath });
      } catch (e) {
        throw new Error(
          "Không tìm thấy dữ liệu người dùng trên trang sau nhiều lần thử"
        );
      }
    }

    const authorInfo = data.__DEFAULT_SCOPE__["webapp.user-detail"]?.userInfo;
    const authorStats = data.__DEFAULT_SCOPE__["webapp.user-detail"];

    if (!authorInfo || !authorInfo.user) {
      throw new Error("Cấu trúc dữ liệu người dùng không hợp lệ");
    }

    const info = {
      ID: authorInfo.user.id || "",
      Username: authorInfo.user.uniqueId || "",
      Nickname: authorInfo.user.nickname || "",
      Url: `https://www.tiktok.com/@${authorInfo.user.uniqueId}`,
      avatar: !!authorInfo.user.avatarLarger,
      Bio: authorInfo.user.signature || "",
      Followers: authorInfo.stats.followerCount || 0,
      Following: authorInfo.stats.followingCount || 0,
      Likes: authorInfo.stats.heartCount || 0,
      Videos: authorInfo.stats.videoCount || 0,
      CreateTime: formatCreateTime(authorInfo.user.createTime),
      verified: authorInfo.user.verified || false,
      uniqueId: authorInfo.user.uniqueId || "",
      title: authorStats.shareMeta.title || "",
      description: authorStats.shareMeta.desc || "",
      more: {
        user: {
          ...authorInfo.user,
          avatar: !!authorInfo.user.avatarLarger
            ? authorInfo.user.avatarLarger
            : authorInfo.user.avatarThumb,
          createTime: formatCreateTime(authorInfo.user.createTime),
        },
        status: {
          ...authorInfo.stats,
        },
        shareMeta: {
          ...(authorStats?.shareMeta || {}),
        },
      },
    };
    // exportDataToExcel(info, sim, phone, "tiktok_data.xlsx");
    // exportDataToJson(info, sim, phone, "tiktok_data.json");
    return info;
  } catch (error) {
    console.error("[getInfo] Lỗi:", error.message);
    throw error;
  }
};

export default getInfo;
