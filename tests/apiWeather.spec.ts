import { test, expect, request, APIRequestContext } from "@playwright/test";
import { faker } from "@faker-js/faker";

test.describe("Weather API tests", () => {
  let apiContext: APIRequestContext;
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

  test.beforeEach(async ({ playwright }) => {
    apiContext = await playwright.request.newContext(); // baseURL z configa
  });

  test("GET /weather/current returns valid weather data", async () => {
    const response = await apiContext.get("/api/practice/v1/weather/current");
    const body = await response.json();

    expect(response.status()).toBe(200);

    expect(body).toHaveProperty("temp");
    expect(body).toHaveProperty("wind");
    expect(body).toHaveProperty("date");

    expect(typeof body.temp).toBe("number");
    expect(typeof body.wind).toBe("number");
    expect(typeof body.date).toBe("string");

    expect(body.temp).toBeGreaterThanOrEqual(-50);
    expect(body.temp).toBeLessThanOrEqual(60);
    expect(body.wind).toBeGreaterThanOrEqual(0);
    expect(body.wind).toBeLessThanOrEqual(200);
    expect(body.date).toMatch(dateRegex);
  });

  test("POST /weather/day returns weather data for valid date", async () => {
    const requestBody = { day: "2025-10-25" };
    const response = await apiContext.post("/api/practice/v1/weather/day", {
      data: requestBody,
    });
    const body = await response.json();

    expect(response.status()).toBe(200);

    expect(body).toHaveProperty("date");
    expect(body).toHaveProperty("temp");

    expect(body.date).toBe(requestBody.day);
    expect(body.date).toMatch(dateRegex);
    expect(typeof body.temp).toBe("number");
    expect(body.temp).toBeGreaterThanOrEqual(-50);
    expect(body.temp).toBeLessThanOrEqual(60);
  });

  test("POST /weather/day returns error for invalid date format", async () => {
    const requestBody = { day: "2025-13-32" };
    const response = await apiContext.post("/api/practice/v1/weather/day", {
      data: requestBody,
    });
    const body = await response.json();

    expect(response.status()).toBe(400);

    expect(body).toHaveProperty("error");
    expect(body.error).toHaveProperty("message");
    expect(typeof body.error.message).toBe("string");
  });
});

test.describe("Auth API - /register", () => {
  let apiContext: APIRequestContext;
  const endpoint = "/api/practice/v1/weather/auth/register";

  test.beforeEach(async ({ playwright }) => {
    apiContext = await playwright.request.newContext(); // baseURL z configa
  });

  test("should register a new user successfully (200)", async () => {
    // 🔹 Arrange
    const requestBody = {
      username: faker.internet.username().slice(0, 10), // max 10 znaków
      password: faker.internet.password(),
      isAdmin: true,
    };

    // 🔹 Act
    const response = await apiContext.post(endpoint, { data: requestBody });
    const body = await response.json();
    console.log("🔍 Response body:", body);

    // 🔹 Assert
    expect(response.status()).toBe(200);
    expect(body).toHaveProperty("message");
    expect(body).toHaveProperty("user");
    expect(body.user).toHaveProperty("id");
    expect(body.user).toHaveProperty("username");
    expect(body.user).toHaveProperty("isAdmin");

    expect(body.user.username).toBe(requestBody.username);
    expect(body.user.isAdmin).toBe(true);
    expect(typeof body.user.id).toBe("string");
  });

  test("should return 400 for duplicate username", async () => {
    // 🔹 Arrange
    const duplicateUsername = faker.internet.username().slice(0, 10);
    const requestBody = {
      username: duplicateUsername,
      password: "string",
      isAdmin: false,
    };

    // 🔹 Act
    await apiContext.post(endpoint, { data: requestBody }); // pierwszy raz OK
    const response = await apiContext.post(endpoint, { data: requestBody }); // drugi raz = błąd
    const body = await response.json();

    // 🔹 Assert
    expect(response.status()).toBe(400);
    expect(body).toHaveProperty("error");
    expect(body.error).toHaveProperty("message");
    expect(typeof body.error.message).toBe("string");
  });

  test("should return 400 for missing fields", async () => {
    // 🔹 Arrange
    const requestBody = {
      username: "", // brak nazwy
      password: "", // brak hasła
      isAdmin: true,
    };

    // 🔹 Act
    const response = await apiContext.post(endpoint, { data: requestBody });
    const body = await response.json();

    // 🔹 Assert
    expect(response.status()).toBe(400);
    expect(body).toHaveProperty("error");
    expect(body.error).toHaveProperty("message");
    expect(typeof body.error.message).toBe("string");
  });
});

test.describe("Weather Events API - /event", () => {
  let authContext: APIRequestContext;
  const endpoint = "/api/practice/v1/weather/event";

  test.beforeAll(async () => {
    const apiContext = await request.newContext();

    // 🔹 Dane użytkownika
    const username = faker.internet
      .username()
      .replace(/[^a-zA-Z0-9\-]/g, "")
      .slice(0, 10);
    const password = "TestPass123";

    // 🔹 Rejestracja
    const registerResponse = await apiContext.post(
      "/api/practice/v1/weather/auth/register",
      {
        data: { username, password, isAdmin: false },
      }
    );

    const registerBody = await registerResponse.json();

    // 🔹 Logowanie
    const loginResponse = await apiContext.post(
      "/api/practice/v1/weather/auth/login",
      {
        data: { username, password },
      }
    );

    const loginBody = await loginResponse.json();

    const token = loginBody.token;
    expect(token).toBeTruthy(); // upewniamy się, że token istnieje
    console.log(token);

    // 🔹 Kontekst z autoryzacją
    authContext = await request.newContext({
      extraHTTPHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  });

  test("should create a weather event successfully (200)", async () => {
    const requestBody = {
      day: "2025-10-25",
      event: "Storm warning",
    };

    const response = await authContext.post(endpoint, { data: requestBody });
    const body = await response.json();

    expect(response.status()).toBe(200);
    expect(body).toHaveProperty("id");
    expect(body).toHaveProperty("day", requestBody.day);
    expect(body).toHaveProperty("event", requestBody.event);
    expect(body).toHaveProperty("userId");
    expect(body).toHaveProperty("username");
    expect(body).toHaveProperty("createdAt");
    expect(body).toHaveProperty("updatedAt");
  });

  test("should return 400 for missing event field", async () => {
    const requestBody = {
      day: "2025-10-25",
      event: "", // brak treści
    };

    const response = await authContext.post(endpoint, { data: requestBody });
    const body = await response.json();

    expect(response.status()).toBe(400);
    expect(body).toHaveProperty("error");
    expect(body.error).toHaveProperty("message");
    expect(typeof body.error.message).toBe("string");
  });

  test("should return 401 when unauthorized", async () => {
    const unauthContext = await request.newContext(); // bez tokena

    const response = await unauthContext.post(endpoint, {
      data: {
        day: "2025-10-25",
        event: "Unauthorized test",
      },
    });

    const body = await response.json();

    expect(response.status()).toBe(401);
    expect(body).toHaveProperty("error");
    expect(body.error).toHaveProperty("message");
    expect(typeof body.error.message).toBe("string");
  });
});

test.describe("Weather Events API - PUT /event", () => {
  let authContext: APIRequestContext;
  let createdEventId: number;
  const endpoint = "/api/practice/v1/weather/event";

  test.beforeAll(async () => {
    const apiContext = await request.newContext();

    const username = faker.internet
      .username()
      .replace(/[^a-zA-Z0-9\-]/g, "")
      .slice(0, 10);
    const password = "TestPass123";

    // 🔐 Rejestracja
    await apiContext.post("/api/practice/v1/weather/auth/register", {
      data: { username, password, isAdmin: false },
    });

    // 🔑 Logowanie
    const loginResponse = await apiContext.post(
      "/api/practice/v1/weather/auth/login",
      {
        data: { username, password },
      }
    );

    const loginBody = await loginResponse.json();
    const token = loginBody.token;
    expect(token).toBeTruthy();

    // 🔐 Kontekst z autoryzacją
    authContext = await request.newContext({
      extraHTTPHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });

    // 🌩️ Utworzenie eventu do późniejszej edycji
    const createResponse = await authContext.post(endpoint, {
      data: {
        day: "2025-10-25",
        event: "Initial event",
      },
    });

    const createBody = await createResponse.json();
    createdEventId = createBody.id;
    console.log("🆕 Created event ID:", createdEventId);
  });

  test("should update an existing weather event (200)", async () => {
    const updateResponse = await authContext.put(endpoint, {
      data: {
        id: createdEventId,
        event: "Updated event text",
      },
    });

    const body = await updateResponse.json();
    console.log("✏️ Update response:", body);

    expect(updateResponse.status()).toBe(200);
    expect(body).toHaveProperty("id", createdEventId);
    expect(body).toHaveProperty("event", "Updated event text");
    expect(body).toHaveProperty("updatedAt");
  });

  test("should return 400 for missing event field", async () => {
    const response = await authContext.put(endpoint, {
      data: {
        id: createdEventId,
        event: "", // niepoprawna wartość
      },
    });

    const body = await response.json();
    console.log("⚠️ Bad request response:", body);

    expect(response.status()).toBe(400);
    expect(body).toHaveProperty("error");
    expect(body.error).toHaveProperty("message");
  });

  test("should return 404 for non-existing event", async () => {
    const response = await authContext.put(endpoint, {
      data: {
        id: 999999, // zakładamy, że taki event nie istnieje
        event: "Ghost update",
      },
    });

    const body = await response.json();
    console.log("👻 Not found response:", body);

    expect(response.status()).toBe(404);
    expect(body).toHaveProperty("error");
    expect(body.error).toHaveProperty("message");
  });
});
