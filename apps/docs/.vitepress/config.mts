import { withMermaid } from "vitepress-plugin-mermaid";
import { docsSidebar } from "./sidebar";

export default withMermaid({
  base: "/api-docs/",
  lang: "vi-VN",
  title: "IncomSG Docs",
  description: "Tài liệu hướng dẫn vận hành hệ thống Loyalty Commerce IncomSG",
  cleanUrls: true,
  appearance: false,
  vite: {
    optimizeDeps: {
      include: [
        "mermaid",
        "mermaid > fastdom",
        "mermaid > dayjs",
        "mermaid > @braintree/sanitize-url",
        "mermaid > cytoscape",
        "mermaid > cytoscape-cose-bilkent",
        "mermaid > cytoscape-fcose",
      ],
    },
  },
  themeConfig: {
    search: {
      provider: "local",
      options: {
        translations: {
          button: { buttonText: "Tìm kiếm", buttonAriaLabel: "Tìm kiếm tài liệu" },
          modal: {
            noResultsText: "Không tìm thấy kết quả cho",
            resetButtonTitle: "Xóa tìm kiếm",
            footer: { selectText: "chọn", navigateText: "di chuyển", closeText: "đóng" },
          },
        },
      },
    },
    nav: [
      { text: "Hướng dẫn", link: "/getting-started/overview" },
      { text: "Vận hành CMS", link: "/merchant/store-profile" },
      { text: "API & Swagger", link: "/api/overview" },
    ],
    sidebar: docsSidebar,
    outline: {
      level: [2, 3],
      label: "Trong trang này",
    },
    docFooter: {
      prev: "Trang trước",
      next: "Trang tiếp theo",
    },
    darkModeSwitchLabel: "Giao diện",
    sidebarMenuLabel: "Danh mục",
    returnToTopLabel: "Lên đầu trang",
  },
});
