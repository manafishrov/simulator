// Browser adapter for the unmodified Pico controller. Each WebAssembly
// instance owns one vehicle. No USB, hardware or transport code is linked.
#include "control/controller.h"
#include <string.h>

static control_state_t state;
static control_output_t output;
static float direction[8];
static float demand[6];

// RovConfig defaults at firmware cc11455. control_init supplies the identity
// pin order, positive spin directions and unit translation coefficients.
void reset(void) {
    control_init(&state);
    control_settings_t settings = state.settings;
    settings.roll = settings.pitch = settings.yaw = (control_axis_t){6, 2, 0.6f, 120};
    settings.depth = (control_axis_t){2, 0, 0.5f, 0.5f};
    settings.power[0] = 30;
    settings.power[1] = 50;
    settings.power[2] = 30;
    const float allocation[8][8] = {
        { 1,  1, 0,  0, -1,  0, 0, 0},
        { 1, -1, 0,  0,  1,  0, 0, 0},
        { 0,  0, 1,  1,  0,  1, 0, 0},
        { 0,  0, 1,  1,  0, -1, 0, 0},
        { 0,  0, 1, -1,  0,  1, 0, 0},
        { 0,  0, 1, -1,  0, -1, 0, 0},
        {-1, -1, 0,  0,  1,  0, 0, 0},
        {-1,  1, 0,  0, -1,  0, 0, 0},
    };
    memcpy(settings.allocation, allocation, sizeof(allocation));
    control_apply_settings(&state, &settings);
    memset(direction, 0, sizeof(direction));
    memset(demand, 0, sizeof(demand));
    memset(&output, 0, sizeof(output));
    for (int i = 0; i < 8; ++i) output.motors[i] = 1000;
}

float *inputs(void) { return direction; }
float *axes(void) { return demand; }
uint16_t *motors(void) { return output.motors; }
float *attitude(void) { return output.current_q; }
float *target(void) { return output.desired_q; }
float target_depth(void) { return output.desired_depth; }
void set_depth(float depth) { control_set_depth(&state, depth); }

void command(float depth, float rate, int stabilized, int holding) {
    control_pressure(&state, depth, rate);
    control_command(&state, direction, 1.0f / 60.0f, stabilized, holding);
}

int sample(float ax, float ay, float az, float gx, float gy, float gz) {
    const control_sample_t imu = {.accel = {ax, ay, az}, .gyro = {gx, gy, gz}};
    // The factory sway and yaw columns are negatives of each other. Motor
    // outputs alone cannot recover the six independent body demands. Read
    // them with an identity mixer on a disposable copy of this sample.
    control_state_t probe = state;
    control_output_t unmixed;
    memset(probe.settings.allocation, 0, sizeof(probe.settings.allocation));
    for (int i = 0; i < 8; ++i) probe.settings.allocation[i][i] = 1;
    control_step(&probe, &imu, 0.002f, &unmixed);
    for (int i = 0; i < 6; ++i) demand[i] = (unmixed.motors[i] - 1000) / 300.0f;

    control_step(&state, &imu, 0.002f, &output);
    return output.work_percent;
}
