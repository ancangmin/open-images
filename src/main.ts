import { createApp } from "vue";
import { createRouter, createWebHashHistory } from "vue-router";
import { createPinia } from "pinia";
import App from "./App.vue";
import "./styles.css";
import { initDB } from "./utils/db";

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", redirect: "/gallery" },
    { path: "/gallery", name: "gallery", component: () => import("./views/GalleryView.vue") },
    { path: "/editor/:id?", name: "editor", component: () => import("./views/EditorView.vue") },
    { path: "/rating", name: "rating", component: () => import("./views/RatingView.vue") },
    { path: "/models", name: "models", component: () => import("./views/ModelManagerView.vue") },
  ],
});

const pinia = createPinia();

const app = createApp(App);
app.use(router);
app.use(pinia);

initDB().catch(console.error);

app.mount("#app");
