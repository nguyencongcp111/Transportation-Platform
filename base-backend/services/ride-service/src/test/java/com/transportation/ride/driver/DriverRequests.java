package com.transportation.ride.driver;

/** JSON bodies for the driver profile API, shared by several tests. */
final class DriverRequests {

    private DriverRequests() {
    }

    static String profile(String plate) {
        return profile("0901234567", plate, "TAXI_4");
    }

    static String profile(String phone, String plate, String vehicleTypeCode) {
        return """
                {"fullName":"Nguyễn Văn Tài","phone":"%s","licenseNumber":"GPLX-0001",
                 "vehicle":{"plateNumber":"%s","makeModel":"Toyota Vios","color":"Trắng","vehicleTypeCode":"%s"}}"""
                .formatted(phone, plate, vehicleTypeCode);
    }
}
