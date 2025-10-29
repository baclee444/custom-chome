// exportToExcel-formatted.js
import XLSX from "xlsx";
import fs from "fs";

const MAX_ROWS_PER_SHEET = 1_000_000; // Excel giới hạn chính thức

export default function exportDataToExcel(
  data,
  sim = "",
  phone = "",
  fileName = "tiktok_data.xlsx"
) {
  try {
    const dataArray = Array.isArray(data) ? data : [data];
    if (dataArray.length === 0) {
      return 0;
    }

    let allData = [];

    // Nếu file tồn tại → đọc dữ liệu cũ từ tất cả sheet
    if (fs.existsSync(fileName)) {
      try {
        const workbookOld = XLSX.readFile(fileName);
        workbookOld.SheetNames.forEach((sheetName) => {
          const ws = workbookOld.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(ws);
          allData = [...allData, ...jsonData];
        });
        console.log(`Đã đọc ${allData.length} dòng dữ liệu cũ`);
      } catch (err) {
        console.warn("Không đọc được file cũ, tạo mới...");
      }
    }

    const newData = dataArray.map((item, index) => ({
      STT: allData.length + index + 1,
      ID: item.ID || "",
      Username: item.Username || "",
      avatar: item.avatar ? "Có" : "Không",
      Following: item.Following || 0,
      Likes: item.Likes || 0,
      Videos: item.Videos || 0,
      Url: item.Url || "",
      CreateTime: item.CreateTime || new Date().toLocaleString("vi-VN"),
      sim,
      phone,
    }));

    allData = [...allData, ...newData];

    const workbook = XLSX.utils.book_new();
    const totalSheets = Math.ceil(allData.length / MAX_ROWS_PER_SHEET);

    for (let i = 0; i < totalSheets; i++) {
      const start = i * MAX_ROWS_PER_SHEET;
      const end = Math.min((i + 1) * MAX_ROWS_PER_SHEET, allData.length);
      const sheetData = allData.slice(start, end);
      const ws = XLSX.utils.json_to_sheet(sheetData);

      ws["!cols"] = [
        { wch: 8 }, // STT
        { wch: 20 }, // ID
        { wch: 20 }, // Username
        { wch: 10 }, // avatar
        { wch: 12 }, // Following
        { wch: 15 }, // Likes
        { wch: 10 }, // Videos
        { wch: 35 }, // Url
        { wch: 20 }, // CreateTime
        { wch: 15 }, // sim
        { wch: 15 }, // phone
      ];

      const sheetName = `TikTok_Data_${i + 1}`;
      XLSX.utils.book_append_sheet(workbook, ws, sheetName);
      console.log(`🧾 Đã thêm ${sheetName} (${sheetData.length} dòng)`);
    }

    XLSX.writeFile(workbook, fileName);
    console.log(
      `Xuất tổng cộng ${allData.length} dòng (${totalSheets} sheet) → "${fileName}"`
    );

    return allData.length;
  } catch (error) {
    console.error("Lỗi khi xuất Excel:", error);
    return {
      is: false,
      error,
    };
  }
}
