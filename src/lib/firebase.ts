import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Cấu hình Firebase của dự án Skybeds-PMS
const firebaseConfig = {
  apiKey: 'AIzaSyDYxSKhb5wJnto1rhWVWVrSv_ypUaL35bY',
  authDomain: 'skybeds-pms.firebaseapp.com',
  projectId: 'skybeds-pms',
  storageBucket: 'skybeds-pms.firebasestorage.app',
  messagingSenderId: '532043417219',
  appId: '1:532043417219:web:c1fd3640c25b5129b43db6'
};

// Khởi tạo Firebase - Kiểm tra nếu app đã tồn tại thì dùng lại, tránh lỗi Next.js reload
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Xuất biến db (Firestore) để sử dụng toàn dự án
export const db = getFirestore(app);
