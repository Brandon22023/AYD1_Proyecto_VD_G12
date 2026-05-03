from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
import time

driver = webdriver.Chrome()
wait = WebDriverWait(driver, 20)

try:
    driver.get("http://localhost:5173/login")

    # Email
    wait.until(
        EC.presence_of_element_located((By.ID, "email"))
    ).send_keys("diegoapblo@gmail.com")

    # Password
    wait.until(
        EC.presence_of_element_located((By.ID, "password"))
    ).send_keys("1Pruebas@@2025")

    wait.until(
        EC.element_to_be_clickable(
            (By.XPATH, "//button[contains(., 'Iniciar')]")
        )
    ).click()

    wait.until(
        EC.presence_of_element_located(
            (By.XPATH, "//*[contains(text(), 'Este usuario/correo aun no ha sido regustrado')]")
           
        )
       
        
    )
    time.sleep(3) 

    print("Login Erróneo: el usuario NO fue registrado y se mostró un error")

finally:
    driver.quit()
