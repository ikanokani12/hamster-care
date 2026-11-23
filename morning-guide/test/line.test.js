import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { handleLineWebhook, parseAddMessage, verifySignature } from "../src/line.js";
import { createMemoryStore } from "../src/store/memory.js";

const SECRET = "test-secret";
const sign = (body) => createHmac("sha256", SECRET).update(body).digest("base64");

function setup(config = {}) {
  const store = createMemoryStore([
    { id: "s1", name: "喫茶A", area: "一宮", drinkPrice: 450, tags: ["茶碗蒸し"], contents: "トースト", lat: 35.30, lng: 136.80 },
    { id: "s2", name: "喫茶B", area: "尾西", drinkPrice: 380, tags: ["小倉"], contents: "小倉トースト" },
  ]);
  const replies = [];
  const deps = {
    store,
    reply: async (token, messages) => replies.push({ token, messages }),
    config: { channelSecret: SECRET, siteUrl: "https://example.web.app", adminUserIds: ["Uadmin"], ...config },
    logger: { error: (...a) => { throw a[1]; } },
  };
  const send = async (event) => {
    const rawBody = Buffer.from(JSON.stringify({ events: [{ replyToken: "tok", source: { userId: "Uuser" }, ...event }] }));
    const res = await handleLineWebhook({ rawBody, signature: sign(rawBody) }, deps);
    assert.equal(res.status, 200);
    return replies.pop();
  };
  const say = (text, userId = "Uuser") => send({ type: "message", source: { userId }, message: { type: "text", text } });
  return { store, send, say };
}

test("署名が不正なら 401", async () => {
  const rawBody = Buffer.from('{"events":[]}');
  assert.equal(await verifySignature(rawBody, sign(rawBody), SECRET), true);
  assert.equal(await verifySignature(rawBody, sign("x"), SECRET), false);
  const res = await handleLineWebhook({ rawBody, signature: "AAAA" }, { config: { channelSecret: SECRET } });
  assert.equal(res.status, 401);
});

test("キーワード検索で Flex カルーセルが返る", async () => {
  const { say } = setup();
  const r = await say("茶碗蒸し");
  assert.match(r.messages[0].text, /1件/);
  const carousel = r.messages[1];
  assert.equal(carousel.type, "flex");
  assert.equal(carousel.contents.contents.length, 1);
  assert.equal(carousel.contents.contents[0].footer.contents[0].action.uri, "https://example.web.app/?shop=s1");
});

test("「検索 安い順」で値段順", async () => {
  const { say } = setup();
  const r = await say("検索 安い順");
  const names = r.messages[1].contents.contents.map((b) => b.body.contents[0].contents[1].text);
  assert.deepEqual(names, ["喫茶B", "喫茶A"]);
});

test("該当なしはメッセージ", async () => {
  const { say } = setup();
  const r = await say("ラーメン");
  assert.match(r.messages[0].text, /見つからなかった/);
});

test("位置情報で近い店（10km以内・座標あり）", async () => {
  const { send } = setup();
  const r = await send({ type: "message", message: { type: "location", latitude: 35.301, longitude: 136.801 } });
  const bubbles = r.messages[1].contents.contents;
  assert.equal(bubbles.length, 1);
  assert.match(bubbles[0].body.contents[1].text, /約0\.1km/);
});

test("「追加」だけならテンプレートを返す", async () => {
  const { say } = setup();
  const r = await say("追加");
  assert.match(r.messages[1].text, /^追加\n店名：/);
});

test("parseAddMessage：全角コロン・別名", () => {
  const p = parseAddMessage("追加\n店名：喫茶C\nエリア: 木曽川\n値段＝４２０円\n特徴：茶碗蒸しが熱い\n関係ない行");
  assert.deepEqual(p, { name: "喫茶C", area: "木曽川", drinkPrice: "４２０円", comment: "茶碗蒸しが熱い" });
});

test("一般ユーザーの追加は承認待ち → 管理者が承認で公開", async () => {
  const { say, store } = setup();
  const r = await say("追加\n店名：喫茶C\nエリア：木曽川\n値段：420\n内容：おにぎり");
  assert.match(r.messages[0].text, /確認してから公開/);
  const pending = await store.listShops({ status: "pending" });
  assert.equal(pending.length, 1);
  assert.equal(pending[0].submittedBy, "Uuser");
  assert.equal(pending[0].source, "line");

  // 一般ユーザーは承認できない（検索扱いになる）
  await say(`承認 ${pending[0].id}`);
  assert.equal((await store.getShop(pending[0].id)).status, "pending");

  const list = await say("承認待ち", "Uadmin");
  assert.match(list.messages[0].text, new RegExp(`承認 ${pending[0].id}`));
  const ok = await say(`承認 ${pending[0].id}`, "Uadmin");
  assert.match(ok.messages[0].text, /承認にしました/);
  assert.equal((await store.getShop(pending[0].id)).status, "published");
});

test("管理者の追加は即公開", async () => {
  const { say, store } = setup();
  const r = await say("追加\n店名：喫茶D\nエリア：一宮\n値段：400", "Uadmin");
  assert.match(r.messages[0].text, /ほお袋にしまった/);
  assert.equal((await store.listShops()).length, 3);
});

test("追加の入力エラー", async () => {
  const { say } = setup();
  const r = await say("追加\n店名：喫茶E");
  assert.match(r.messages[0].text, /エリアは必須/);
});

test("myid と 友だち追加", async () => {
  const { say, send } = setup();
  assert.match((await say("myid")).messages[0].text, /Uuser/);
  const f = await send({ type: "follow" });
  assert.match(f.messages[0].text, /友だち追加ありがとう/);
});

test("おすすめ：チロル評価の高い順、バブルに評価が出る", async () => {
  const { say, store } = setup();
  await store.updateShop("s2", { rating: 5 });
  await store.updateShop("s1", { rating: 3 });
  const r = await say("おすすめ");
  const bubbles = r.messages[1].contents.contents;
  assert.equal(bubbles[0].body.contents[0].contents[1].text, "喫茶B");
  assert.ok(JSON.stringify(bubbles[0]).includes("🌻🌻🌻🌻🌻"));
  assert.equal(bubbles[0].body.contents[0].contents[0].url, "https://example.web.app/img/icon.png");
});
