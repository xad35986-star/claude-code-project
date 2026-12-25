# Piece kapi 匹斯咖啡官網：上線與維護說明

## 這個網站由什麼組成

| 部分 | 做法 | 費用 |
|---|---|---|
| 網站本體 | 靜態網頁（HTML/CSS/JS），`python3 build.py` 產生到 `dist/` | — |
| 主機 | Netlify（自動 HTTPS、全球 CDN） | 免費方案即可起步 |
| 商品／價格／門市資料後台 | Decap CMS，網址 `你的網域/admin`，用 GitHub 帳號登入 | 免費 |
| 下單與收款 | 購物車把訂單內容帶進官方 LINE @809cjzvh，由專人處理 7-11 店到店貨到付款或郵局宅配，滿 $2,000 免運 | — |
| 表單 | Netlify Forms：試豆申請、課程詢問、合作聯絡 | 免費方案有每月送出數量上限，以 Netlify 最新方案為準 |
| 網域 | 自行購買（例如 piecekapi.com.tw） | 每年約數百到一千多元 |

資料檔案：
- `data/products.json`：所有商品、價格、豆單月份、多件優惠規則
- `data/store.json`：地址、電話、營業時間、LINE／IG／FB 連結、公休日

這兩個檔案都可以在後台用表單修改，不必改程式。

---

## 一、第一次上線（約 30–60 分鐘）

### 1. 把網站放上 GitHub
1. 註冊 GitHub 帳號（github.com），建立一個私人儲存庫，例如 `piece-kapi-site`。
2. 把整個 `piece-kapi-site` 資料夾上傳到這個儲存庫，不需要上傳 `dist/` 和 `preview-index.html`。

### 2. 接上 Netlify
1. 到 netlify.com 用 GitHub 帳號註冊。
2. **Add new site → Import an existing project → GitHub**，選 `piece-kapi-site`。
3. 建置設定已寫在 `netlify.toml`，不用另外填：
   - Build command：`python3 build.py`
   - Publish directory：`dist`
4. 按 **Deploy**。約一分鐘後，會得到一個 `xxxx.netlify.app` 網址，網站就上線了。

### 3. 開啟表單通知
1. Netlify 後台 → 你的網站 → **Forms**，會看到 `wholesale`（試豆申請）、`course`（課程詢問）和 `contact`（合作聯絡）三個表單。
2. **Forms → Form notifications → Add notification → Email notification**，填入店家信箱，有人送出表單就會寄信給你。
3. 所有送出的資料都保存在 Netlify 的 Forms 頁面，可以查詢，也可以匯出 CSV。
4. 網站訂單不經過這裡，客人會在購物車按「前往官方 LINE 下單」，訂單明細直接出現在官方 LINE 對話中。

### 4. 開啟後台登入（Decap CMS）
1. 在 GitHub：**Settings → Developer settings → OAuth Apps → New OAuth App**
   - Homepage URL：你的網站網址
   - Authorization callback URL：`https://api.netlify.com/auth/done`
   - 建立後記下 Client ID，再產生一組 Client Secret。
2. 在 Netlify：**Site configuration → Access & security → OAuth → Install provider → GitHub**，貼上 Client ID 和 Client Secret。
3. 打開 `admin/config.yml`，把 `repo: YOUR-GITHUB-ACCOUNT/piece-kapi-site` 改成你的帳號和儲存庫名稱，存檔後上傳到 GitHub。
4. 打開 `你的網站/admin`，用 GitHub 登入，就能修改商品、價格、門市資料和上傳照片。按「發布」後，網站約一分鐘內更新。

> 如果要讓店員也能進後台，請到 GitHub 儲存庫的 Settings → Collaborators 邀請他們。

---

## 二、綁定網域

1. 在網域商（例如 Gandi、Cloudflare、GoDaddy、PChome 買網域）購買網域。
2. Netlify → **Domain management → Add a domain**，輸入網域。
3. 到網域商的 DNS 設定新增兩筆紀錄：
   - `A` 紀錄：主機名稱 `@`，值 `75.2.60.5`
   - `CNAME` 紀錄：主機名稱 `www`，值 `你的網站名稱.netlify.app`

   這兩個值以 Netlify 畫面上顯示的為準。也可以照 Netlify 的提示，把整個網域的 DNS 改交給 Netlify 代管。
4. DNS 生效需要數分鐘到 48 小時。Netlify 會自動申請免費 HTTPS 憑證。
5. 打開 `build.py`，把 `SITE_URL = ""` 改成正式網址，例如 `SITE_URL = "https://www.piecekapi.com.tw"`，上傳後網站會自動產生 `sitemap.xml` 和 canonical 網址。

---

## 三、SEO：上線後要做的事
1. **Google Search Console**（search.google.com/search-console）：新增網域並驗證，提交 `https://你的網域/sitemap.xml`。
2. **Google 商家檔案**（business.google.com）：建立或認領門市，地址、營業時間、照片要和網站一致。這對「台南 咖啡豆」這類在地搜尋最有幫助。
3. 每個頁面都已經設定好標題、描述、Open Graph 分享資訊，以及結構化資料（店家資訊 CafeOrCoffeeShop、商品頁 Product）。
4. 地址確定後，可以在 `build.py` 的 `ORG_LD` 補上 `streetAddress`、`telephone` 和 `openingHours`。

---

## 四、日常維護
| 想做的事 | 去哪裡 |
|---|---|
| 換本月豆單、改價格、下架商品 | `/admin` → 商品與豆單 → 商品管理 |
| 改多件優惠規則 | `/admin` → 商品管理 → 多件優惠 |
| 填地址、電話、營業時間、LINE／IG／FB | `/admin` → 門市與聯絡資訊 |
| 更新公休日 | `/admin` → 門市與聯絡資訊 → 公休日，格式：`{"2027-01": [3, 4, 10]}` |
| 換網站照片 | 照 `assets/photos/README.md` 的檔名放進 `assets/photos/` |
| 看網站訂單 | 官方 LINE @809cjzvh 的聊天室 |
| 看試豆申請、課程詢問、合作聯絡 | Netlify → Forms |
| 改配送方式、免運門檻、購物說明 | `/admin` → 門市與聯絡資訊 |

---

## 五、未來擴充：線上付款、物流、發票、會員

目前的購物流程是：客人在購物車選好商品和配送方式，網站把訂單明細帶進官方 LINE，由專人處理 7-11 店到店貨到付款或郵局宅配。之後要開放線上付款時，建議這樣做：

### 金流＋物流＋電子發票：綠界 ECPay（同一家廠商可以一次處理三件事）
1. 用公司或行號申請綠界特店，取得 MerchantID、HashKey 和 HashIV。
2. 在 Netlify Functions（`netlify/functions/`）新增兩支程式：
   - `create-order`：在伺服器端重新計算訂單金額（不能相信瀏覽器傳來的金額），產生 CheckMacValue 簽章，轉到綠界付款頁。
   - `ecpay-notify`：接收綠界的付款結果（ReturnURL），驗證 CheckMacValue 後把訂單標成已付款。
3. 訂單要有地方存，建議接 Supabase 或 Airtable 當訂單資料庫，後台可以看付款狀態和出貨狀態。
4. 物流：綠界物流 API 支援 7-11、全家超商取貨和宅配，選店頁面可以直接嵌進結帳流程。
5. 電子發票：綠界電子發票 API，付款成功後自動開立。
6. 開發時先用綠界公開的測試環境（stage）跑通，再換正式帳號。

> 如果之後不想自己維護程式，也可以把商店部分改用 SHOPLINE 或 Cyberbiz。品牌頁面保留，在「咖啡商品」頁連到開店平台的商店即可。

### 會員與優惠
接上訂單資料庫後，可以加入會員登入（例如 Supabase Auth 或 LINE Login）、累積消費和折扣碼。
