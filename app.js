const form = document.querySelector("#dealForm");
const resetBtn = document.querySelector("#resetBtn");
const lookupBtn = document.querySelector("#lookupBtn");
const lookupStatus = document.querySelector("#lookupStatus");
const freeLookupBtn = document.querySelector("#freeLookupBtn");
const freeStatus = document.querySelector("#freeStatus");
const manualCompInputs = [...document.querySelectorAll(".manual-rent-comp")];
const useMedianBtn = document.querySelector("#useMedianBtn");
let manualRentMedian = 0;

const defaults = {
  price: 520000,
  rent: 3800,
  downPayment: 25,
  rate: 6.75,
  loanYears: 30,
  closingCost: 3,
  tax: 7200,
  insurance: 1800,
  hoa: 220,
  repairs: 8,
  management: 8,
  vacancy: 6,
  appreciation: 3,
  rentGrowth: 2.5,
  holdingYears: 7,
  sellingCost: 6,
};

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const pct = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
});

function number(name) {
  return Number(form.elements[name].value || 0);
}

function payment(principal, annualRate, years) {
  const monthlyRate = annualRate / 100 / 12;
  const months = years * 12;
  if (!principal || !months) return 0;
  if (!monthlyRate) return principal / months;
  return principal * (monthlyRate * (1 + monthlyRate) ** months) / ((1 + monthlyRate) ** months - 1);
}

function remainingBalance(principal, annualRate, years, paidMonths) {
  const monthlyRate = annualRate / 100 / 12;
  const months = years * 12;
  if (!principal) return 0;
  if (!monthlyRate) return Math.max(0, principal * (1 - paidMonths / months));
  const pmt = payment(principal, annualRate, years);
  return Math.max(0, principal * (1 + monthlyRate) ** paidMonths - pmt * (((1 + monthlyRate) ** paidMonths - 1) / monthlyRate));
}

function readDeal() {
  const price = number("price");
  const rent = number("rent");
  const loan = price * (1 - number("downPayment") / 100);
  const monthlyDebt = payment(loan, number("rate"), number("loanYears"));
  const vacancy = rent * number("vacancy") / 100;
  const repairs = rent * number("repairs") / 100;
  const management = rent * number("management") / 100;
  const monthlyTax = number("tax") / 12;
  const monthlyInsurance = number("insurance") / 12;
  const monthlyHoa = number("hoa");
  const operatingCosts = vacancy + repairs + management + monthlyTax + monthlyInsurance + monthlyHoa;
  const noiMonthly = rent - operatingCosts;
  const cashFlow = noiMonthly - monthlyDebt;
  const downCash = price * number("downPayment") / 100;
  const closingCash = price * number("closingCost") / 100;
  const cashInvested = downCash + closingCash;
  const annualNOI = noiMonthly * 12;
  const annualDebt = monthlyDebt * 12;
  const capRate = price ? annualNOI / price : 0;
  const cashOnCash = cashInvested ? cashFlow * 12 / cashInvested : 0;
  const dscr = annualDebt ? annualNOI / annualDebt : 0;
  const breakevenRent = monthlyDebt + monthlyTax + monthlyInsurance + monthlyHoa;
  const variableCostRate = (number("vacancy") + number("repairs") + number("management")) / 100;
  const trueBreakevenRent = variableCostRate < 1 ? breakevenRent / (1 - variableCostRate) : 0;
  const holdingYears = number("holdingYears");
  const exitValue = price * (1 + number("appreciation") / 100) ** holdingYears;
  const saleCost = exitValue * number("sellingCost") / 100;
  const balance = remainingBalance(loan, number("rate"), number("loanYears"), holdingYears * 12);
  const exitEquity = exitValue - saleCost - balance;
  let cumulativeCashFlow = 0;
  for (let year = 0; year < holdingYears; year += 1) {
    const yearRent = rent * (1 + number("rentGrowth") / 100) ** year;
    const yearVariableCosts = yearRent * (number("vacancy") + number("repairs") + number("management")) / 100;
    const yearFixedCosts = monthlyTax + monthlyInsurance + monthlyHoa + monthlyDebt;
    cumulativeCashFlow += (yearRent - yearVariableCosts - yearFixedCosts) * 12;
  }
  const equityMultiple = cashInvested ? (exitEquity + cumulativeCashFlow) / cashInvested : 0;

  return {
    price,
    rent,
    loan,
    monthlyDebt,
    vacancy,
    repairs,
    management,
    monthlyTax,
    monthlyInsurance,
    monthlyHoa,
    operatingCosts,
    noiMonthly,
    cashFlow,
    cashInvested,
    annualNOI,
    capRate,
    cashOnCash,
    dscr,
    trueBreakevenRent,
    exitEquity,
    holdingYears,
    equityMultiple,
  };
}

function scoreDeal(deal) {
  const checks = [
    {
      label: `月现金流 ${money.format(deal.cashFlow)}。`,
      good: deal.cashFlow >= 250,
      bad: deal.cashFlow < 0,
      note: deal.cashFlow >= 250 ? "有缓冲" : deal.cashFlow >= 0 ? "偏薄" : "每月倒贴",
    },
    {
      label: `现金回报率 ${pct.format(deal.cashOnCash)}。`,
      good: deal.cashOnCash >= 0.08,
      bad: deal.cashOnCash < 0.04,
      note: deal.cashOnCash >= 0.08 ? "达到常见目标" : deal.cashOnCash >= 0.04 ? "一般" : "偏低",
    },
    {
      label: `DSCR ${deal.dscr.toFixed(2)}。`,
      good: deal.dscr >= 1.25,
      bad: deal.dscr < 1,
      note: deal.dscr >= 1.25 ? "贷款覆盖较稳" : deal.dscr >= 1 ? "刚好覆盖" : "NOI 不足以覆盖贷款",
    },
    {
      label: `Cap Rate ${pct.format(deal.capRate)}。`,
      good: deal.capRate >= 0.065,
      bad: deal.capRate < 0.045,
      note: deal.capRate >= 0.065 ? "收益率不错" : deal.capRate >= 0.045 ? "要看升值和税务" : "租金支撑弱",
    },
  ];
  const points = checks.reduce((sum, item) => sum + (item.good ? 2 : item.bad ? 0 : 1), 0);
  return { checks, points };
}

function setText(id, value) {
  document.querySelector(`#${id}`).textContent = value;
}

function setStatus(message, tone = "neutral") {
  lookupStatus.textContent = message;
  lookupStatus.className = tone === "bad" ? "bad-text" : tone === "good" ? "good-text" : "";
}

function setFreeStatus(message, tone = "neutral") {
  freeStatus.textContent = message;
  freeStatus.className = tone === "bad" ? "bad-text" : tone === "good" ? "good-text" : "";
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function updateManualMedian() {
  const values = manualCompInputs.map((input) => Number(input.value)).filter((value) => value > 0);
  manualRentMedian = values.length >= 2 ? median(values) : 0;
  setText("manualMedian", manualRentMedian ? money.format(manualRentMedian) : "至少填 2 个");
  useMedianBtn.disabled = !manualRentMedian;
}

function lookupFreeBaseline() {
  const zip = document.querySelector("#freeZip").value.trim();
  if (!/^\d{5}$/.test(zip)) {
    setFreeStatus("请输入 5 位美国 ZIP Code。", "bad");
    return;
  }
  document.querySelector("#zillowRentLink").href = `https://www.zillow.com/homes/for_rent/${zip}_rb/`;
  document.querySelector("#redfinRentLink").href = `https://www.redfin.com/zipcode/${zip}/apartments-for-rent`;
  document.querySelector("#zillowSaleLink").href = `https://www.zillow.com/homes/${zip}_rb/`;
  document.querySelector("#redfinSaleLink").href = `https://www.redfin.com/zipcode/${zip}`;
  document.querySelector("#freeSummary").hidden = false;
  setFreeStatus("搜索入口已生成。优先选择 1 mile 内、同户型、近期挂牌的 comps。", "good");
}

function apiValue(id) {
  return document.querySelector(`#${id}`).value.trim();
}

function maybeSetInput(name, value) {
  if (Number.isFinite(value) && value > 0) {
    form.elements[name].value = Math.round(value);
  }
}

function buildAvmParams() {
  const params = new URLSearchParams();
  params.set("address", apiValue("propertyAddress"));
  params.set("propertyType", apiValue("propertyType"));
  ["bedrooms", "bathrooms", "squareFootage", "maxRadius", "compCount"].forEach((id) => {
    const value = apiValue(id);
    if (value) params.set(id, value);
  });
  params.set("lookupSubjectAttributes", "true");
  return params;
}

async function fetchRentCast(path, params, apiKey) {
  const response = await fetch(`https://api.rentcast.io/v1${path}?${params.toString()}`, {
    headers: {
      Accept: "application/json",
      "X-Api-Key": apiKey,
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.message || `RentCast 请求失败 (${response.status})`);
  }
  return body;
}

function renderComps(id, comps, label) {
  const container = document.querySelector(`#${id}`);
  const rows = (comps || []).slice(0, 5).map((comp) => {
    const details = [
      comp.propertyType,
      comp.bedrooms != null ? `${comp.bedrooms} bd` : "",
      comp.bathrooms != null ? `${comp.bathrooms} ba` : "",
      comp.squareFootage ? `${comp.squareFootage.toLocaleString()} sqft` : "",
      comp.distance != null ? `${comp.distance.toFixed(2)} mi` : "",
      comp.status,
    ].filter(Boolean).join(" · ");
    return `<div class="comp-item">
      <div>
        <strong>${comp.formattedAddress || "地址未知"}</strong>
        <span>${details || "暂无细节"}</span>
      </div>
      <div class="comp-price">${money.format(comp.price || 0)}${label}</div>
    </div>`;
  });
  container.innerHTML = rows.length ? rows.join("") : `<p class="api-note">没有返回可展示的 comps。</p>`;
}

async function lookupMarketData() {
  const address = apiValue("propertyAddress");
  const apiKey = apiValue("apiKey");
  if (!address) {
    setStatus("先输入完整地址，格式建议为 Street, City, State, Zip。", "bad");
    return;
  }
  if (!apiKey) {
    setStatus("需要 RentCast API key 才能自动查询；没有 key 时可以继续手动输入房价和租金。", "bad");
    return;
  }

  lookupBtn.disabled = true;
  setStatus("正在查询估算租金和房价 comps...");
  try {
    const params = buildAvmParams();
    const [rentData, valueData] = await Promise.all([
      fetchRentCast("/avm/rent/long-term", params, apiKey),
      fetchRentCast("/avm/value", params, apiKey),
    ]);

    sessionStorage.setItem("rentcastApiKey", apiKey);
    const subject = rentData.subjectProperty || valueData.subjectProperty || {};
    maybeSetInput("rent", rentData.rent);
    maybeSetInput("price", valueData.price || subject.lastSalePrice);
    if (subject.bedrooms != null && !apiValue("bedrooms")) document.querySelector("#bedrooms").value = subject.bedrooms;
    if (subject.bathrooms != null && !apiValue("bathrooms")) document.querySelector("#bathrooms").value = subject.bathrooms;
    if (subject.squareFootage != null && !apiValue("squareFootage")) document.querySelector("#squareFootage").value = subject.squareFootage;

    setText("autoRent", money.format(rentData.rent || 0));
    setText("rentRange", `区间 ${money.format(rentData.rentRangeLow || 0)} - ${money.format(rentData.rentRangeHigh || 0)}`);
    setText("autoValue", money.format(valueData.price || 0));
    setText("valueRange", `区间 ${money.format(valueData.priceRangeLow || 0)} - ${money.format(valueData.priceRangeHigh || 0)}`);
    setText("rentToValue", valueData.price ? pct.format((rentData.rent || 0) / valueData.price) : "0%");
    document.querySelector("#marketSummary").hidden = false;
    document.querySelector("#compsGrid").hidden = false;
    renderComps("rentComps", rentData.comparables, "/mo");
    renderComps("saleComps", valueData.comparables, "");
    update();
    setStatus("已自动填入估算月租和估算房价。请再用真实挂牌价、税费、保险和维修检查结果校正。", "good");
  } catch (error) {
    setStatus(error.message, "bad");
  } finally {
    lookupBtn.disabled = false;
  }
}

function colorClass(value, goodAt, badBelow) {
  if (value >= goodAt) return "good-text";
  if (value < badBelow) return "bad-text";
  return "warn-text";
}

function drawBars(canvas, items) {
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  const max = Math.max(...items.map((item) => item.value), 1);
  const colors = ["#226d8f", "#1f7a55", "#a86612", "#b83d3d", "#5b6f95", "#d6a93b"];
  ctx.font = "700 22px system-ui";
  items.forEach((item, index) => {
    const y = 24 + index * 48;
    const barWidth = Math.max(4, (item.value / max) * (width - 220));
    ctx.fillStyle = colors[index % colors.length];
    ctx.fillRect(150, y, barWidth, 24);
    ctx.fillStyle = "#17211b";
    ctx.fillText(item.label, 0, y + 20);
    ctx.fillStyle = "#66746b";
    ctx.textAlign = "right";
    ctx.fillText(money.format(item.value), width - 4, y + 20);
    ctx.textAlign = "left";
  });
}

function drawStress(canvas, deal) {
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  const scenarios = [-15, -10, -5, 0, 5, 10].map((change) => {
    const rent = deal.rent * (1 + change / 100);
    const variableCosts = rent * (number("vacancy") + number("repairs") + number("management")) / 100;
    const fixedCosts = deal.monthlyTax + deal.monthlyInsurance + deal.monthlyHoa + deal.monthlyDebt;
    return { change, flow: rent - variableCosts - fixedCosts };
  });
  const min = Math.min(...scenarios.map((s) => s.flow), 0);
  const max = Math.max(...scenarios.map((s) => s.flow), 1);
  const plotTop = 28;
  const plotHeight = height - 76;
  const zeroY = plotTop + (max / (max - min)) * plotHeight;
  ctx.strokeStyle = "#d9e1dc";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, zeroY);
  ctx.lineTo(width - 20, zeroY);
  ctx.stroke();
  scenarios.forEach((scenario, index) => {
    const x = 42 + index * ((width - 90) / (scenarios.length - 1));
    const y = plotTop + ((max - scenario.flow) / (max - min)) * plotHeight;
    ctx.fillStyle = scenario.flow >= 0 ? "#1f7a55" : "#b83d3d";
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#17211b";
    ctx.font = "700 20px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(`${scenario.change > 0 ? "+" : ""}${scenario.change}%`, x, height - 26);
    ctx.fillStyle = "#66746b";
    ctx.fillText(money.format(scenario.flow), x, Math.max(20, y - 16));
  });
  ctx.textAlign = "left";
}

function update() {
  const deal = readDeal();
  const scored = scoreDeal(deal);
  const verdictPanel = document.querySelector("#verdictPanel");
  const verdictText = document.querySelector("#verdictText");
  const verdictReason = document.querySelector("#verdictReason");
  let verdict = "谨慎调查";
  let reason = "数字不算差，但安全边际有限，建议继续压价或核对租金和维修。";
  let tone = "warn";
  if (scored.points >= 7) {
    verdict = "值得进一步买";
    reason = "现金流、贷款覆盖和收益率同时过线，可以进入尽调和出价阶段。";
    tone = "good";
  } else if (scored.points <= 3) {
    verdict = "暂时不建议买";
    reason = "当前假设下收益或现金流偏弱，除非价格、租金或贷款条件明显改善。";
    tone = "bad";
  }
  verdictPanel.dataset.tone = tone;
  verdictText.textContent = verdict;
  verdictReason.textContent = reason;

  setText("monthlyCashFlow", money.format(deal.cashFlow));
  setText("cashOnCash", pct.format(deal.cashOnCash));
  setText("capRate", pct.format(deal.capRate));
  setText("dscr", deal.dscr.toFixed(2));
  setText("expenseRatio", `成本占比 ${pct.format(deal.operatingCosts / Math.max(deal.rent, 1))}`);
  setText("breakevenRent", `${money.format(deal.trueBreakevenRent)} 打平`);
  setText("cashInvested", money.format(deal.cashInvested));
  setText("noi", money.format(deal.annualNOI));
  setText("exitEquity", money.format(deal.exitEquity));
  setText("equityMultiple", `${deal.equityMultiple.toFixed(2)}x`);
  setText("exitTitle", `${deal.holdingYears} 年退出预估`);
  setText("cashFlowHint", deal.cashFlow >= 0 ? "扣除贷款和运营成本后" : "负现金流，需要额外现金补贴");

  ["monthlyCashFlow", "cashOnCash", "capRate", "dscr"].forEach((id) => {
    document.querySelector(`#${id}`).className = "";
  });
  document.querySelector("#monthlyCashFlow").classList.add(colorClass(deal.cashFlow, 250, 0));
  document.querySelector("#cashOnCash").classList.add(colorClass(deal.cashOnCash, 0.08, 0.04));
  document.querySelector("#capRate").classList.add(colorClass(deal.capRate, 0.065, 0.045));
  document.querySelector("#dscr").classList.add(colorClass(deal.dscr, 1.25, 1));

  document.querySelector("#scoreList").innerHTML = scored.checks.map((item) => {
    const dotClass = item.good ? "good" : item.bad ? "bad" : "";
    return `<li><span class="score-dot ${dotClass}"></span><span>${item.label}<strong> ${item.note}</strong></span></li>`;
  }).join("");

  drawBars(document.querySelector("#costCanvas"), [
    { label: "贷款", value: deal.monthlyDebt },
    { label: "地税", value: deal.monthlyTax },
    { label: "保险", value: deal.monthlyInsurance },
    { label: "HOA", value: deal.monthlyHoa },
    { label: "维修", value: deal.repairs },
    { label: "空置", value: deal.vacancy },
  ]);
  drawStress(document.querySelector("#stressCanvas"), deal);
}

form.addEventListener("input", update);
lookupBtn.addEventListener("click", lookupMarketData);
freeLookupBtn.addEventListener("click", lookupFreeBaseline);
manualCompInputs.forEach((input) => input.addEventListener("input", updateManualMedian));
useMedianBtn.addEventListener("click", () => {
  if (!manualRentMedian) return;
  form.elements.rent.value = Math.round(manualRentMedian);
  update();
  setFreeStatus(`已使用 comps 中位数 ${money.format(manualRentMedian)} 作为月租金。`, "good");
});
resetBtn.addEventListener("click", () => {
  Object.entries(defaults).forEach(([key, value]) => {
    form.elements[key].value = value;
  });
  update();
});

const savedApiKey = sessionStorage.getItem("rentcastApiKey");
if (savedApiKey) {
  document.querySelector("#apiKey").value = savedApiKey;
}
update();
