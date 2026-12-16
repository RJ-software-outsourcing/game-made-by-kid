# 造景與成像

## 從四張照片建立同一個空間

四個方向都由一個世界座標系繪製。X 往正面照片右側，Y 向上，Z 朝正面玻璃。前、左、右、背四個觀察點分別朝 −Z、+X、−X、+Z。缸的內部範圍為 X ±15、Y 0 到 20、Z ±10，每單位按 1.5 公分換算。原始照片只放在測試目錄，供定位及人工比對。遊戲中所有角度都繪製模型。

- `core.js` 與 `habitat.js` 定義地形高度、主體形狀、通道及接觸面。`landscape.js` 產生沉木、拱、濾材、底床與玻璃，`lattice.js` 和 `weave.js` 描述右側的錐形網架。玻璃旁的剖面顆粒有獨立的放置規則。
- `optics.js`、`lens-fit.js`、`calibration.js` 定義各面玻璃的投影、光學修正及取景範圍。相機按畫面比例保留完整缸框，點選時反查實際顯示的光線。自由移動時逐步退出校準視角。
- `flora.js` 的密植版供四面檢查。`space.js` 建立入缸與蝦隻特寫用的疏植版。水草有確定的種子、分布和枝條編號。選擇特寫時，近枝需讓出視線，停蝦的枝條及著足點仍要保留。
- `suit.js` 為有關節的微型人形潛水員。`shrimp.js`、`swimmers.js`、`tarsi.js` 共同定義蝦的肉質層、甲殼、步足、取食足與腹肢。腳端以附近實際三角形作為接觸候選，身體碰撞則用有限數目的取樣球和距離場。海綿可局部壓陷、表層礫石可被推動。遊戲使用有限解析度流場，沒有逐滴模擬水分子。
- `strata.js` 載入由實際底床網格計算的承重高度。每個模型單位有 32 個取樣間隔，依觸鬚、甲片等接觸半徑在四層高度之間插值。跟拍時再檢查視線上每顆碎石的外形。可滾動的表層碎石由 `gravel.js` 分開處理。底床順序或形狀改動後要重算高度資料，啟動時如果編號不符，遊戲會回到一般表面高度。
- `assets/*.png` 是為本作產生的潛水員、葉片及礦物細部材質。攝影機移動時，遮擋、視差、光源與動物的位置均由三維場景決定。

## 燈光分工

依 [OpenAI 的 Afterlight 製作文章](https://developers.openai.com/blog/building-afterlight-with-astra) 所描述的分工，預算較高的靜態反彈光在離線階段運算。瀏覽器用 Three.js 管理網格、相機和 WebGL 2，使用自訂 GLSL 完成材質、動態陰影、反射和曝光。

| 成分 | 計算與更新方式 |
| --- | --- |
| 水面與玻璃 | 用鏡像相機繪製可見側壁和水面倒影，再根據表面法線與視角改變取樣。反射依動作和可見度分攤至不同幀。透明掛盒、立管及近距離甲殼另外讀取已繪製的場景色。 |
| 天光與散射 | 離線追跡保留從環境直接入射與經物體反彈的不同項。每一體積格點保留六個方向，另存一張 480 × 320 的底床光照圖。植物與底床的局部遮光跟隨頂點或礫石編號。 |
| 近處反射 | 每種植栽配置從 12 處水中位置取樣局部環境，插值時考慮觀察角度與盒體交點。 |
| 活動陰影 | 靜態景物、會彎曲的植物和移動生物分開繪製深度，搭配足部與身體的接觸陰影。受擠壓的海綿跟隨同一組變形參數。 |
| 頭燈 | 從頭燈方向取樣深度、表面色、透葉係數和法線。在潛水員附近的三維網格估算局部間接光。按 L 控制頭燈，G 比較間接光。 |
| 水中光束 | 自動與流暢畫質在缸內使用 `water-path.js` 的八段距離。每個 8 × 8 像素區域沿視線逐段評估 11 次環境光和頭燈。最終每個像素用自己的深度裁切最後一段。裝置不支援浮點多重附件時，直接在像素上積分。 |
| HDR 與照片 | 支援浮點色彩附件時使用線性半精度畫面。偵測高動態範圍及 WebGPU 能力後才啟用延伸輸出。攝影模式以成對光圈與子像素偏移取樣，對焦面不隨光圈偏移。PNG 包含顯示轉換，OpenEXR 保留線性場景光值。 |

預先計算的光場對應靜止造景。水草移動、蝦群游過及底床擾動的光線變化是即時近似。玻璃折射、影子濾波、景深、透射和水面焦散也有限制。四張 SDR 參考圖不包含可用來校準絕對亮度的資訊。

## 平板效能

觸控裝置使用獨立的小型光場，降採樣前先還原線性能量，保留底床取樣。可彎曲的植物以緊密排列的頂點儲存，法線採八面體編碼。依輸出幀率調整內部像素數，匯出照片另依拍攝設定繪製。

在支援 [WebGL ASTC](https://registry.khronos.org/webgl/extensions/WEBGL_compressed_texture_astc/) 的觸控裝置上，`atlas.js` 先測試能否上傳 3D 壓縮紋理。若測試通過，六個方向的光場使用 4 × 4 ASTC 區塊。底床貼圖與細葉的透明輪廓維持原有格式。下載失敗、標頭異常或驅動程式拒絕上傳時，可回到同尺寸的未壓縮紋理。網站只下載所需的版本，平板單檔版內含兩種格式。

觸控版用 `leaf-marks.js` 將每個頂點重複出現的顏色、間接光標籤及兩個已量化的葉片座標合併到查表紋理。每個頂點保留兩個 16 位元索引。每株植物的彈簧資料在第四通道記錄起始位置。近拍附加的小葉和莖共用同一頁。CPU 測試覆蓋分頁、重複顏色與附加小葉，`tests/browser-marks.mjs` 可在保留原始屬性的測試版驗證 GPU 還原結果。

固定機位使用多組水流姿勢的可見面聯集。只要切到自由視角就放棄固定機位的遮擋表。缸內將硬景依空間分區，同一區段的可見面共用索引。若繪製次數超出預算，合併小間隙時只補畫三角形。底床以實際網格的最低頂點作保守遮蔽判斷，接近地面和邊縫時停止略過碎石。原始網格一直保留供蝦的腳端接觸查詢。

有些瀏覽器在 WebGL 和 WebGPU 直接交換畫布時會停頓。適用裝置會在 WebGL 發出完成訊號後，把線性半精度幀讀進可以重新映射的 WebGPU 緩衝區。每列對齊 256 位元組，同時最多兩個上傳緩衝區。若兩邊都忙，優先保留最新幀，不持續累積過期畫面。其他裝置可透過高低位元組組對或 SDR 顯示。詳見 [WebGPU 的 HDR 畫布說明](https://developer.chrome.com/blog/new-in-webgpu-129) 及 [WebGPU 規格](https://www.w3.org/TR/webgpu/)。

## 重新計算光場

以下從 `under-glass` 目錄執行，輸出到獨立暫存目錄。遊玩時不必執行這些步驟。完整運算需要大量 CPU 時間、記憶體與磁碟空間。重跑同一個命令可以沿用相同場景、參數及執行檔下已完成的分塊。

```sh
work=$(mktemp -d)
for pass in canopy incident transport gloss
do
  c++ -O3 -ffast-math -std=c++17 -pthread "tools/$pass.cpp" -o "$work/$pass"
done
node tools/export.mjs "$work/dense.tri" --surfaces
node tools/export.mjs "$work/open.tri" --surfaces --dive
node tools/sites.mjs "$work/candidates"
node tools/order.mjs "$work/order.bin"
node tools/strata.mjs "$work/strata.bin"
```

以下是高取樣重建的設定。每種配置可分開執行。調整 `threads` 控制運算執行緒數。

```sh
threads=4
for set in dense open
do
  if test "$set" = dense
  then
    base=""
    rays=192
    height=128
  else
    base="open-"
    rays=256
    height=112
  fi
  mesh="$work/$set.tri"
  "$work/canopy" "$mesh" "$mesh.vtx" "$mesh.ao" "$rays" "$threads"
  "$work/incident" "$mesh" "$mesh.vtx" "$mesh.light" 1024 "$threads" 8
  node tools/canopy-cache.mjs "$mesh.ao" "$mesh.vtx" "$work/${base}canopy.bin" "$rays" "$mesh.light" 1024 8
  "$work/transport" "$mesh" "$mesh.field" "$height" 3072 8 "$threads" "$mesh.floor"
  node tools/cache.mjs "$mesh.field" "$work/${base}transport.bin" "$height" 3072 8
  node tools/compact-canopy.mjs "$work/${base}canopy.bin" "$work/mobile-${base}canopy.bin"
  node tools/compact-field.mjs "$work/${base}transport.bin" "$work/mobile-${base}transport.bin" 84
  "$work/gloss" "$mesh" "$work/${base}gloss.bin" 256 1024 "$threads" "$work/candidates"
  node tools/compact-gloss.mjs "$work/${base}gloss.bin" "$work/mobile-${base}gloss.bin"
done
```

平板的原生區塊格式另外使用 [Arm astcenc 5.7.0](https://github.com/ARM-software/astc-encoder/releases/tag/5.7.0)。完成兩個小型光場後，將下面的執行檔路徑換成本機安裝位置。工具會在同一個暫存目錄產生 `gpu-transport.bin` 和 `gpu-open-transport.bin`。

```sh
node tools/atlas.mjs /path/to/astcenc "$threads" "$work"
```

完整重建重新求每個頂點的反應。局部修模期間也可用 `tools/revise.mjs` 選出改動和鄰近頂點，重算後合併。保留舊取樣的遠端頂點可能和全場重算有微小差異。網格、頂點順序或植物分區改變後，必須一併檢查光場、可見面旗標、工作執行緒產生的排列與幾何雜湊值。

```sh
node tools/sets.mjs "$work/stations-a.bin" 56 2 .091 0123 fine
node tools/sets.mjs "$work/stations-b.bin" 64 2.34 .091 0123 fine
node tools/union.mjs "$work/merged.bin" "$work/stations-a.bin" "$work/stations-b.bin"
node tools/fringe.mjs "$work/merged.bin" "$work/coverage.bin" --adaptive
node tools/sets.mjs "$work/returns.bin" 48 1.6 0 0123456789abc reflected
```

合併步驟保留兩種光柵化尺度實際見到的三角形，不儲存參考圖的顏色。這些參數提供可重建的起點。替換正式資產前先檢查四面、入缸、觸控尺寸、光照切換及幾何一致性。驗收方式見 [四面蝦缸驗收](ACCEPTANCE.md)。
