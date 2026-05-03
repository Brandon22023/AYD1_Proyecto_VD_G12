from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from time import sleep
import random


driver = webdriver.Chrome()
wait = WebDriverWait(driver, 20)

try:

    driver.get("http://localhost:5173/login")

    wait.until(
        EC.presence_of_element_located((By.ID, "email"))
    ).send_keys("diegoapablo@gmail.com")

    wait.until(
        EC.presence_of_element_located((By.ID, "password"))
    ).send_keys("1Pruebas@@2025")

    wait.until(
        EC.element_to_be_clickable(
            (By.XPATH, "//button[contains(., 'Iniciar')]")
        )
    ).click()

    wait.until(lambda d: "/alojamientos_clientes" in d.current_url)


    wait.until(
        EC.element_to_be_clickable(
            (By.XPATH, "//button[contains(., 'Pagos')]")
        )
    ).click()

    wait.until(lambda d: "/gestion_pagos" in d.current_url)


    wait.until(
        EC.element_to_be_clickable(
            (By.XPATH, "//button[contains(., 'Registrar PayPal')]")
        )
    ).click()

    random_number = random.randint(1000, 9999)
    wait.until(
        EC.visibility_of_element_located(
            (By.XPATH, "//input[@placeholder='email@dominio.com']")
        )
    ).send_keys(f"paypal_test{random_number}@correo.com")

    sleep(1)

    wait.until(
        EC.element_to_be_clickable(
            (By.XPATH, "//button[@type='submit' and contains(., 'Registrar tarjeta')]")
        )
    ).click()

    sleep(2)

    wait.until(
        EC.presence_of_element_located(
            (By.XPATH, "//h4[contains(., 'PayPals registrados')]")
        )
    )

    print("Test E2E Agregar PayPal ready")

finally:
    driver.quit()
