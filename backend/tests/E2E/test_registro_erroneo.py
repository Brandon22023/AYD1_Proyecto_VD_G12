from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from time import sleep

driver = webdriver.Chrome()
wait = WebDriverWait(driver, 20)

try:
    


    driver.get("http://localhost:5173/register")

    wait.until(EC.presence_of_element_located((By.ID, "nombre"))).send_keys("Juan")
    driver.find_element(By.ID, "apellido").send_keys("Perez")
    driver.find_element(By.ID, "telefono").send_keys("12345678")
    driver.find_element(By.ID, "telefonoRespaldo").send_keys("87654321")
    driver.find_element(By.ID, "correo").send_keys("juan@test.com")

    driver.find_element(By.ID, "password").send_keys("Password@123")
    driver.find_element(By.ID, "passwordConfirm").send_keys("Password@456")


    wait.until(
        EC.element_to_be_clickable(
            (By.XPATH, "//button[contains(., 'Registrar cliente')]")
        )
    ).click()


    wait.until(
        EC.presence_of_element_located(
            (By.XPATH, "//*[contains(text(),'no coinciden')]")
        )
    )

    print("Test Registro Erróneo Correcto (contraseñas no coinciden)")

    sleep(3)

finally:
    driver.quit()
