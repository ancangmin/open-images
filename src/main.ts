import { createApp } from "vue";
import App from "./App.vue";
import "./styles.css";
import { initDB } from "./utils/db";

// 初始化数据库
initDB().catch(console.error);

createApp(App).mount("#app");
