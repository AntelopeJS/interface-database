import { expect } from "chai";
import { Schema } from "..";

import { getUniqueOrders, Order } from "./datasets/orders";

const tableName = "test-table";
const schema = new Schema<{ [tableName]: Order }>("test-group-operations", {
  [tableName]: Order,
});
const table = schema.instance("default").table(tableName);

const testData = getUniqueOrders();

describe("Group Operations", () => {
  before(async () => {
    await schema.createInstance("default").run();
    await table.delete().run();
  });

  after(async () => {
    await table.delete().run();
    await schema.destroyInstance("default").run();
  });

  it("Insert Test Data", InsertTestData);
  it("Group by Delivery Type with Simple Count", GroupByDeliveryTypeWithCount);
  it(
    "Group by Delivery Type with the Sum of a Mapped Field",
    GroupByDeliveryTypeWithMappedSum,
  );
  it(
    "Group by Delivery Type with the Sum of a Field",
    GroupByDeliveryTypeWithSum,
  );
  it("Group by Delivery Type with Average", GroupByDeliveryTypeWithAverage);
  it(
    "Group by Payment Status with Multiple Aggregations",
    GroupByPaymentStatusWithMultipleAggregations,
  );
  it("Group with Distinct in Callback", GroupWithDistinctInCallback);
  it("Group with Min and Max", GroupWithMinAndMax);
});

async function InsertTestData() {
  const response = await table.insert(testData).run();
  expect(response).to.be.an("array");

  expect(response).to.have.lengthOf(testData.length);
  response.forEach((val) => {
    expect(val).to.be.a("string");
  });
}

async function GroupByDeliveryTypeWithCount() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      orderCount: stream.count(),
      totalOrders: stream.map((row) => row.key("orderId")).count(),
    }))
    .run();

  expect(result).to.be.an("array");
  const expectedGroupCount = new Set(
    testData.map((order) => order.deliveryType),
  ).size;
  expect(result).to.have.lengthOf(expectedGroupCount);

  const expressGroup = result.find((item) => item.deliveryType === "express");
  const standardGroup = result.find((item) => item.deliveryType === "standard");

  const expectedExpressCount = testData.filter(
    (order) => order.deliveryType === "express",
  ).length;
  const expectedStandardCount = testData.filter(
    (order) => order.deliveryType === "standard",
  ).length;

  expect(expressGroup?.orderCount).to.equal(expectedExpressCount);
  expect(standardGroup?.orderCount).to.equal(expectedStandardCount);
  expect(expressGroup?.totalOrders).to.equal(expectedExpressCount);
  expect(standardGroup?.totalOrders).to.equal(expectedStandardCount);
}

async function GroupByDeliveryTypeWithMappedSum() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      totalAmount: stream.map((row) => row.key("totalAmount")).sum(),
    }))
    .run();

  expect(result).to.be.an("array");
  const expressGroup = result.find((item) => item.deliveryType === "express");
  const standardGroup = result.find((item) => item.deliveryType === "standard");

  const expectedExpressAmount = testData
    .filter((order) => order.deliveryType === "express")
    .reduce((sum, order) => sum + order.totalAmount, 0);
  expect(expressGroup?.totalAmount).to.equal(expectedExpressAmount);
  const expectedStandardAmount = testData
    .filter((order) => order.deliveryType === "standard")
    .reduce((sum, order) => sum + order.totalAmount, 0);
  expect(standardGroup?.totalAmount).to.equal(expectedStandardAmount);
}

async function GroupByDeliveryTypeWithSum() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      totalAmount: stream.sum("totalAmount"),
    }))
    .run();

  expect(result).to.be.an("array");
  const expressGroup = result.find((item) => item.deliveryType === "express");
  const standardGroup = result.find((item) => item.deliveryType === "standard");

  const expectedExpressAmount = testData
    .filter((order) => order.deliveryType === "express")
    .reduce((sum, order) => sum + order.totalAmount, 0);
  expect(expressGroup?.totalAmount).to.equal(expectedExpressAmount);
  const expectedStandardAmount = testData
    .filter((order) => order.deliveryType === "standard")
    .reduce((sum, order) => sum + order.totalAmount, 0);
  expect(standardGroup?.totalAmount).to.equal(expectedStandardAmount);
}

async function GroupByDeliveryTypeWithAverage() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      totalOrders: stream.count(),
      averageAmount: stream.avg("totalAmount"),
    }))
    .run();

  expect(result).to.be.an("array");
  const expectedGroupCount = new Set(
    testData.map((order) => order.deliveryType),
  ).size;
  expect(result).to.have.lengthOf(expectedGroupCount);

  result.forEach((item) => {
    expect(item).to.have.property("deliveryType");
    expect(item).to.have.property("totalOrders");
    expect(item).to.have.property("averageAmount");
    expect(item.totalOrders).to.be.a("number");
    expect(item.averageAmount).to.be.a("number");
  });
}

async function GroupByPaymentStatusWithMultipleAggregations() {
  const result = await table
    .group("isPaid", (stream, group) => ({
      isPaid: group,
      orderCount: stream.count(),
      totalRevenue: stream.sum("totalAmount"),
    }))
    .run();

  expect(result).to.be.an("array");
  const expectedGroupCount = new Set(testData.map((order) => order.isPaid))
    .size;
  expect(result).to.have.lengthOf(expectedGroupCount);

  const paidGroup = result.find((item) => item.isPaid === true);
  const unpaidGroup = result.find((item) => item.isPaid === false);

  const expectedPaidCount = testData.filter(
    (order) => order.isPaid === true,
  ).length;
  const expectedUnpaidCount = testData.filter(
    (order) => order.isPaid === false,
  ).length;

  expect(paidGroup?.orderCount).to.equal(expectedPaidCount);
  expect(unpaidGroup?.orderCount).to.equal(expectedUnpaidCount);

  const expectedPaidRevenue = testData
    .filter((order) => order.isPaid === true)
    .reduce((sum, order) => sum + order.totalAmount, 0);
  const expectedUnpaidRevenue = testData
    .filter((order) => order.isPaid === false)
    .reduce((sum, order) => sum + order.totalAmount, 0);

  expect(paidGroup?.totalRevenue).to.equal(expectedPaidRevenue);
  expect(unpaidGroup?.totalRevenue).to.equal(expectedUnpaidRevenue);
}

async function GroupWithDistinctInCallback() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      uniqueCustomers: stream.distinct("customerName"),
    }))
    .run();

  expect(result).to.be.an("array");
  const expectedGroupCount = new Set(
    testData.map((order) => order.deliveryType),
  ).size;
  expect(result).to.have.lengthOf(expectedGroupCount);

  const expressGroup = result.find((item) => item.deliveryType === "express");
  const standardGroup = result.find((item) => item.deliveryType === "standard");

  const expectedExpressCustomers = [
    ...new Set(
      testData
        .filter((o) => o.deliveryType === "express")
        .map((o) => o.customerName),
    ),
  ];
  const expectedStandardCustomers = [
    ...new Set(
      testData
        .filter((o) => o.deliveryType === "standard")
        .map((o) => o.customerName),
    ),
  ];

  expect(expressGroup?.uniqueCustomers).to.be.an("array");
  expect(expressGroup?.uniqueCustomers).to.have.lengthOf(
    expectedExpressCustomers.length,
  );
  expect(standardGroup?.uniqueCustomers).to.be.an("array");
  expect(standardGroup?.uniqueCustomers).to.have.lengthOf(
    expectedStandardCustomers.length,
  );
}

async function GroupWithMinAndMax() {
  const result = await table
    .group("deliveryType", (stream, group) => ({
      deliveryType: group,
      minAmount: stream.min("totalAmount"),
      maxAmount: stream.max("totalAmount"),
    }))
    .run();

  expect(result).to.be.an("array");
  const expectedGroupCount = new Set(
    testData.map((order) => order.deliveryType),
  ).size;
  expect(result).to.have.lengthOf(expectedGroupCount);

  const expressGroup = result.find((item) => item.deliveryType === "express");
  const expressOrders = testData.filter((o) => o.deliveryType === "express");
  const expectedExpressMin = Math.min(
    ...expressOrders.map((o) => o.totalAmount),
  );
  const expectedExpressMax = Math.max(
    ...expressOrders.map((o) => o.totalAmount),
  );
  expect(expressGroup?.minAmount).to.equal(expectedExpressMin);
  expect(expressGroup?.maxAmount).to.equal(expectedExpressMax);

  const standardGroup = result.find((item) => item.deliveryType === "standard");
  const standardOrders = testData.filter((o) => o.deliveryType === "standard");
  const expectedStdMin = Math.min(...standardOrders.map((o) => o.totalAmount));
  const expectedStdMax = Math.max(...standardOrders.map((o) => o.totalAmount));
  expect(standardGroup?.minAmount).to.equal(expectedStdMin);
  expect(standardGroup?.maxAmount).to.equal(expectedStdMax);
}
