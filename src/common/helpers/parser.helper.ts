const stringToBoolean = (value: string | boolean) => {
    try {
        const result = JSON.parse(`${value}`);
        return Boolean(result);
    } catch (error) {
        console.log(error);
    }
};
export const parserHelper = {
    stringToBoolean,
};
