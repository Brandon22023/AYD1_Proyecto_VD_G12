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

    # Login
    wait.until(
        EC.element_to_be_clickable(
            (By.XPATH, "//button[contains(., 'Iniciar')]")
        )
    ).click()

    
    wait.until(lambda d: "/alojamientos_clientes" in d.current_url)

    
    driver.get("http://localhost:5173/editar_perfil")

    
    wait.until(EC.presence_of_element_located((By.ID, "nombre")))

    
    driver.find_element(By.ID, "contrasena").send_keys("Password@123")
    driver.find_element(By.ID, "confirmar_contrasena").send_keys("Password@456")

    
    wait.until(
        EC.element_to_be_clickable(
            (By.XPATH, "//button[contains(., 'Guardar cambios')]")
        )
    ).click()

    sleep(3)

    wait.until(
        EC.element_to_be_clickable(
            (By.XPATH, "//button[contains(., 'Sí, enviar')]")
        )
    ).click()

    

    wait.until(
        EC.presence_of_element_located(
            (By.XPATH, "//*[contains(text(),'Las contraseñas no coinciden')]")
        )
    )


    sleep(2)

    print("Test E2E Editar Perfil Erróneo PASÓ")

finally:
    driver.quit()
