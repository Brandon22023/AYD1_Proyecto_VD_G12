from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from time import sleep

driver = webdriver.Chrome()
wait = WebDriverWait(driver, 20)

try:
    driver.get("http://localhost:5173/login")

    # Email
    wait.until(
        EC.presence_of_element_located((By.ID, "email"))
    ).send_keys("diegoapablo@gmail.com")

    # Password
    wait.until(
        EC.presence_of_element_located((By.ID, "password"))
    ).send_keys("1Pruebas@@2025")

    sleep(2)

    wait.until(
        EC.element_to_be_clickable(
            (By.XPATH, "//button[contains(., 'Iniciar')]")
        )
    ).click()

    wait.until(lambda d: "/alojamientos_clientes" in d.current_url)

    sleep(3)
    
    print("Login exitoso: el usuario fue autenticado y redirigido")

finally:
    driver.quit()
