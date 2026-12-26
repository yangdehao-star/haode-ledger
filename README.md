# 豪德记账

一个可以装到 iPhone 主屏幕的记账应用。数据只存在手机本地，不联网。

## 功能

- **记账**：支出和收入，自带数字键盘、分类、日期、备注
- **明细**：按月查看，按天分组，每天有小计，点记录可编辑或删除
- **预算**：月度总预算和分类预算，用到 80% 变橙色提醒，超过 100% 变红色警告；本月还会算日均可用额度
- **图表**：支出或收入的分类环形图、近六个月趋势柱状图、分类排行榜
- **分类管理**：可增删改，自带 10 个支出分类和 6 个收入分类
- **视觉主题**：固定使用原创「星夜黄昏」主题，跟随系统深色模式自动切换明暗配色
- **导出导入**：CSV（Excel 能直接打开，带 BOM 头）和 JSON 备份；导入按记录 ID 去重，重复导入不会产生重复账目

## 视觉主题

应用固定使用「星夜黄昏」主题，不再提供主题切换入口。视觉元素包括原创暮色山湖、彗星、星点、系绳结与黄昏光晕，灵感来自《你的名字。》。

主题只用配色和原创矢量纹样做风格化表达，不包含任何动漫作品的角色、标志或官方美术素材。样式定义在 `css/themes.css`，矢量素材位于 `img/`。

## 装到 iPhone

必须先把它放到一个网址上，本地文件不能安装。

**第 1 步：部署**

任选一种方式：

- **WorkBuddy 一键发布**：告诉我"帮我发布"，我直接给你一个在线链接
- **GitHub Pages**：把整个文件夹推到一个仓库，仓库设置里开启 Pages
- **自己的服务器**：把文件夹整个放到任意静态托管服务（需 HTTPS）

**第 2 步：添加到主屏幕**

1. 用 iPhone 自带的 Safari 打开网址（微信内置浏览器不行）
2. 点底部工具栏中间的分享按钮
3. 菜单往下滑，点"添加到主屏幕"
4. 右上角点"添加"
5. 从主屏幕图标打开，就是全屏应用，断网也能用

必须从主屏幕图标打开才有全屏效果；在 Safari 标签页里打开会带地址栏。

## 数据安全

- 所有账目存在手机浏览器的 localStorage 里，不上传任何服务器
- 清除浏览器数据、卸载应用或换手机，账目会丢
- 建议每月在"我的"页导出一次 JSON 备份，换手机时导入即可恢复

## 文件说明

```
index.html              页面骨架
css/style.css           基础样式（安全区、深色模式）
css/themes.css          星夜黄昏主题的配色与纹样
img/                    主题原创矢量素材（黄昏山湖、系绳结）
js/app.js               全部业务逻辑，无第三方依赖
manifest.webmanifest    PWA 安装配置
sw.js                   离线缓存
icons/                  主屏幕图标（180/192/512，含 maskable 版本）
tools/make-icons.js     图标生成脚本（纯 Node，无依赖）
tools/verify.js         界面与交互自动化验证（需 playwright-core）
tools/verify-themes.js  星夜黄昏主题渲染与旧数据兼容验证（需 playwright-core）
tools/test-export.js    导出导入逻辑测试
```

## 重新生成图标

```bash
node tools/make-icons.js
```

## 本地预览

```bash
node -e "const h=require('http'),f=require('fs'),p=require('path');const T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};h.createServer((q,s)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const x=p.join(process.cwd(),u);f.readFile(x,(e,d)=>{if(e){s.writeHead(404);return s.end()}s.writeHead(200,{'Content-Type':T[p.extname(x)]||'application/octet-stream'});s.end(d)})}).listen(5173,'127.0.0.1',()=>console.log('http://127.0.0.1:5173'))"
```

服务在 `http://127.0.0.1:5173`。同一局域网下的手机访问电脑 IP 也能打开预览，但正式安装建议走 HTTPS 部署。
